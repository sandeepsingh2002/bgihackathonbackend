import prisma from '../../config/db';
import { generateQRCode } from '../../utils/qr';
import { signQrPayload } from '../../utils/traceQr';
import { generateProductionBatchTraceId } from '../../utils/traceId';

export interface ReceiptItem {
  rawMaterialLotId: string;
}

export interface ProductionBatchInputDto {
  rawMaterialLotId: string;
  quantityUsed: number;
}

/**
 * Manufacturer receives raw material lots from producers (custody transfer).
 */
export const receiveManufacturerReceipts = async (
  manufacturerId: string,
  items: ReceiptItem[],
) => {
  if (!items.length) throw new Error('At least one lot is required');

  const results = [];

  for (const item of items) {
    const lot = await prisma.rawMaterialLot.findUnique({
      where: { id: item.rawMaterialLotId },
    });
    if (!lot) throw new Error(`Raw material lot not found: ${item.rawMaterialLotId}`);
    if (lot.currentOwnerType !== 'PRODUCER' || lot.currentOwnerId !== lot.producerId) {
      throw new Error(`Lot ${lot.lotNumber} is not held by the producer for transfer`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.rawMaterialLot.update({
        where: { id: lot.id },
        data: {
          currentOwnerType: 'MANUFACTURER',
          currentOwnerId: manufacturerId,
          status: 'AT_MANUFACTURER',
        },
      });

      await tx.inventoryItem.deleteMany({
        where: {
          traceId: lot.traceId,
          ownerType: 'PRODUCER',
          ownerId: lot.producerId,
        },
      });

      await tx.inventoryItem.create({
        data: {
          ownerType: 'MANUFACTURER',
          ownerId: manufacturerId,
          traceId: lot.traceId,
          itemType: 'RAW_MATERIAL_LOT',
          quantity: lot.quantity,
          availableQuantity: lot.quantity,
        },
      });

      await tx.chainEvent.create({
        data: {
          traceId: lot.traceId,
          productionBatchId: null,
          actorType: 'MANUFACTURER',
          actorId: manufacturerId,
          eventType: 'MANUFACTURER_RECEIVED',
          notes: `Manufacturer received lot ${lot.lotNumber}`,
          metadata: { rawMaterialLotId: lot.id },
        },
      });
    });

    results.push({ rawMaterialLotId: lot.id, traceId: lot.traceId, lotNumber: lot.lotNumber });
  }

  return { received: results };
};

/**
 * Create a production batch from one or more raw material lots (must be in manufacturer custody).
 */
export const createProductionBatch = async (
  manufacturerId: string,
  data: {
    batchNumber: string;
    productName: string;
    productCategory: string;
    quantityProduced: number;
    unit: string;
    manufacturingDate: Date;
    expiryDate?: Date | null;
    inputs: ProductionBatchInputDto[];
  },
) => {
  if (!data.inputs.length) throw new Error('At least one input lot is required');

  const traceId = generateProductionBatchTraceId();

  await prisma.$transaction(async (tx) => {
    for (const input of data.inputs) {
      const lot = await tx.rawMaterialLot.findUnique({
        where: { id: input.rawMaterialLotId },
      });
      if (!lot) throw new Error(`Raw material lot not found: ${input.rawMaterialLotId}`);
      if (lot.currentOwnerType !== 'MANUFACTURER' || lot.currentOwnerId !== manufacturerId) {
        throw new Error(`Lot ${lot.lotNumber} is not in your custody`);
      }
      if (input.quantityUsed <= 0 || input.quantityUsed > lot.quantity) {
        throw new Error(`Invalid quantity for lot ${lot.lotNumber}`);
      }
    }

    const batch = await tx.productionBatch.create({
      data: {
        traceId,
        manufacturerId,
        batchNumber: data.batchNumber,
        productName: data.productName,
        productCategory: data.productCategory,
        quantityProduced: data.quantityProduced,
        unit: data.unit,
        manufacturingDate: data.manufacturingDate,
        expiryDate: data.expiryDate ?? null,
        currentOwnerType: 'MANUFACTURER',
        currentOwnerId: manufacturerId,
        status: 'DRAFT',
      },
    });

    for (const input of data.inputs) {
      const lot = await tx.rawMaterialLot.findUnique({
        where: { id: input.rawMaterialLotId },
      });
      if (!lot) throw new Error('Lot missing');

      const remaining = lot.quantity - input.quantityUsed;
      await tx.rawMaterialLot.update({
        where: { id: lot.id },
        data: {
          quantity: remaining,
          status: remaining <= 0 ? 'CONSUMED' : 'PARTIALLY_CONSUMED',
        },
      });

      await tx.productionBatchInput.create({
        data: {
          productionBatchId: batch.id,
          rawMaterialLotId: lot.id,
          quantityUsed: input.quantityUsed,
          unit: lot.unit,
        },
      });

      const inv = await tx.inventoryItem.findFirst({
        where: {
          ownerType: 'MANUFACTURER',
          ownerId: manufacturerId,
          traceId: lot.traceId,
        },
      });
      if (inv) {
        const nextAvail = inv.availableQuantity - input.quantityUsed;
        if (nextAvail < 0) throw new Error('Inventory mismatch');
        if (nextAvail === 0) {
          await tx.inventoryItem.delete({ where: { id: inv.id } });
        } else {
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: {
              availableQuantity: nextAvail,
              quantity: nextAvail,
            },
          });
        }
      }

      await tx.chainEvent.create({
        data: {
          traceId: lot.traceId,
          productionBatchId: batch.id,
          actorType: 'MANUFACTURER',
          actorId: manufacturerId,
          eventType: 'MANUFACTURER_PROCESSED',
          notes: `Consumed in production batch ${data.batchNumber}`,
          metadata: { productionBatchId: batch.id, quantityUsed: input.quantityUsed },
        },
      });
    }

    await tx.inventoryItem.create({
      data: {
        ownerType: 'MANUFACTURER',
        ownerId: manufacturerId,
        traceId: batch.traceId,
        itemType: 'PRODUCTION_BATCH',
        quantity: data.quantityProduced,
        availableQuantity: data.quantityProduced,
      },
    });

    await tx.chainEvent.create({
      data: {
        traceId: batch.traceId,
        productionBatchId: batch.id,
        actorType: 'MANUFACTURER',
        actorId: manufacturerId,
        eventType: 'MANUFACTURER_PROCESSED',
        notes: `Production batch ${data.batchNumber} created`,
        metadata: { batchId: batch.id },
      },
    });
  });

  const created = await prisma.productionBatch.findUnique({
    where: { traceId },
  });
  return created!;
};

/**
 * Generate signed consumer QR for a production batch (final package).
 */
export const generateProductionBatchQr = async (
  manufacturerId: string,
  batchId: string,
) => {
  const batch = await prisma.productionBatch.findFirst({
    where: { id: batchId, manufacturerId },
  });
  if (!batch) throw new Error('Production batch not found');

  const qrPayload = {
    traceId: batch.traceId,
    productId: batch.id,
    batchNumber: batch.batchNumber,
    version: batch.qrVersion || 1,
  };

  const qrSignature = signQrPayload(qrPayload as Record<string, unknown>);
  const qrString = JSON.stringify({ ...qrPayload, signature: qrSignature });
  const qrCodeUrl = await generateQRCode(qrString);

  await prisma.productionBatch.update({
    where: { id: batch.id },
    data: {
      qrPayload: qrPayload as object,
      qrSignature,
      qrCodeUrl,
      status: batch.status === 'DRAFT' ? 'ACTIVE' : batch.status,
    },
  });

  return { traceId: batch.traceId, qrCodeUrl, qrPayload, qrSignature };
};

export const listProductionBatches = async (manufacturerId: string) => {
  return prisma.productionBatch.findMany({
    where: { manufacturerId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      traceId: true,
      batchNumber: true,
      productName: true,
      productCategory: true,
      quantityProduced: true,
      unit: true,
      status: true,
      manufacturingDate: true,
      expiryDate: true,
      qrCodeUrl: true,
      createdAt: true,
    },
  });
};

export const getProductionBatch = async (manufacturerId: string, batchId: string) => {
  const batch = await prisma.productionBatch.findFirst({
    where: { id: batchId, manufacturerId },
    include: {
      inputs: { include: { rawMaterialLot: true } },
      chainEvents: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!batch) throw new Error('Production batch not found');
  return batch;
};
