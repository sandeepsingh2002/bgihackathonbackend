import prisma from '../../config/db';
import { verifyQrSignature } from '../../utils/traceQr';

/**
 * Public consumer trace: prefer final production batch, then product, then raw lot.
 */
export const getPublicTrace = async (traceId: string) => {
  const batch = await prisma.productionBatch.findUnique({
    where: { traceId },
    include: {
      manufacturer: {
        include: { profile: true },
      },
      inputs: {
        include: {
          rawMaterialLot: {
            include: {
              producer: { include: { profile: true } },
            },
          },
        },
      },
      chainEvents: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (batch) {
    const producers = batch.inputs.map((i) => ({
      lot: {
        traceId: i.rawMaterialLot.traceId,
        lotNumber: i.rawMaterialLot.lotNumber,
        materialName: i.rawMaterialLot.materialName,
        materialCategory: i.rawMaterialLot.materialCategory,
        quantity: i.rawMaterialLot.quantity,
        unit: i.rawMaterialLot.unit,
      },
      producer: i.rawMaterialLot.producer.profile
        ? {
            id: i.rawMaterialLot.producer.id,
            businessName: i.rawMaterialLot.producer.profile.businessName,
            producerType: i.rawMaterialLot.producer.profile.producerType,
            city: i.rawMaterialLot.producer.profile.city,
            state: i.rawMaterialLot.producer.profile.state,
            country: i.rawMaterialLot.producer.profile.country,
          }
        : { id: i.rawMaterialLot.producer.id },
      quantityUsed: i.quantityUsed,
      unit: i.unit,
    }));

    const shipmentItems = await prisma.shipmentItem.findMany({
      where: { traceId: batch.traceId },
      include: {
        shipment: {
          include: {
            vehicle: true,
          },
        },
      },
    });

    const shipments = shipmentItems.map((si) => ({
      shipmentCode: si.shipment.shipmentCode,
      status: si.shipment.status,
      senderType: si.shipment.senderType,
      senderId: si.shipment.senderId,
      receiverType: si.shipment.receiverType,
      receiverId: si.shipment.receiverId,
      dispatchedAt: si.shipment.dispatchedAt,
      deliveredAt: si.shipment.deliveredAt,
      quantity: si.quantity,
      itemType: si.itemType,
      vehicle: si.shipment.vehicle,
    }));

    const warehouseIds = new Set<string>();
    for (const ev of batch.chainEvents) {
      if (ev.locationType === 'WAREHOUSE' && ev.locationId) warehouseIds.add(ev.locationId);
    }
    const warehouses =
      warehouseIds.size > 0
        ? await prisma.warehouse.findMany({
            where: { id: { in: [...warehouseIds] } },
          })
        : [];

    let retailer: Record<string, unknown> | null = null;
    const lastRetail = [...batch.chainEvents]
      .reverse()
      .find((e) => e.eventType === 'RETAILER_RECEIVED' || e.locationType === 'RETAIL_STORE');
    if (lastRetail?.locationId) {
      const store = await prisma.retailStore.findUnique({
        where: { id: lastRetail.locationId },
        include: { retailer: { include: { profile: true } } },
      });
      if (store) {
        retailer = {
          store: {
            id: store.id,
            storeName: store.storeName,
            city: store.city,
            state: store.state,
          },
          retailer: store.retailer.profile
            ? {
                id: store.retailer.id,
                businessName: store.retailer.profile.businessName,
                retailerType: store.retailer.profile.retailerType,
              }
            : { id: store.retailer.id },
        };
      }
    }

    const qrOk =
      batch.qrSignature && batch.qrPayload && verifyQrSignature(batch.qrPayload as Record<string, unknown>, batch.qrSignature);

    const timeline = batch.chainEvents.map((e) => ({
      id: e.id,
      eventType: e.eventType,
      actorType: e.actorType,
      actorId: e.actorId,
      createdAt: e.createdAt,
      locationType: e.locationType,
      locationId: e.locationId,
      notes: e.notes,
      metadata: e.metadata,
    }));

    return {
      kind: 'PRODUCTION_BATCH' as const,
      product: {
        traceId: batch.traceId,
        batchNumber: batch.batchNumber,
        name: batch.productName,
        category: batch.productCategory,
        quantityProduced: batch.quantityProduced,
        unit: batch.unit,
        manufacturingDate: batch.manufacturingDate,
        expiryDate: batch.expiryDate,
        status: batch.status,
        qrCodeUrl: batch.qrCodeUrl,
        qrAuthentic: qrOk,
      },
      manufacturer: batch.manufacturer.profile
        ? {
            id: batch.manufacturer.id,
            businessName: batch.manufacturer.profile.businessName,
            manufacturerType: batch.manufacturer.profile.manufacturerType,
            city: batch.manufacturer.profile.city,
            state: batch.manufacturer.profile.state,
            country: batch.manufacturer.profile.country,
          }
        : { id: batch.manufacturer.id },
      producers,
      shipments,
      warehouses,
      retailer,
      timeline,
    };
  }

  const product = await prisma.product.findUnique({
    where: { traceId },
    include: {
      producer: { include: { profile: true } },
      manufacturer: { include: { profile: true } },
    },
  });

  if (product) {
    const events = await prisma.chainEvent.findMany({
      where: { traceId },
      orderBy: { createdAt: 'asc' },
    });
    const qrOk =
      product.qrSignature &&
      product.qrPayload &&
      verifyQrSignature(product.qrPayload as Record<string, unknown>, product.qrSignature);

    return {
      kind: 'PRODUCT' as const,
      product: {
        traceId: product.traceId,
        uniqueProductId: product.uniqueProductId,
        name: product.name,
        category: product.category,
        batchNumber: product.batchNumber,
        status: product.status,
        manufacturingDate: product.manufacturingDate,
        expiryDate: product.expiryDate,
        qrCodeUrl: product.qrCodeUrl,
        qrAuthentic: qrOk,
      },
      manufacturer: product.manufacturer?.profile
        ? {
            id: product.manufacturer.id,
            businessName: product.manufacturer.profile.businessName,
            manufacturerType: product.manufacturer.profile.manufacturerType,
            city: product.manufacturer.profile.city,
            state: product.manufacturer.profile.state,
          }
        : product.manufacturer
          ? { id: product.manufacturer.id }
          : null,
      producers: product.producer?.profile
        ? [
            {
              producer: {
                id: product.producer.id,
                businessName: product.producer.profile.businessName,
                producerType: product.producer.profile.producerType,
                city: product.producer.profile.city,
                state: product.producer.profile.state,
              },
            },
          ]
        : [],
      shipments: [],
      warehouses: [],
      retailer: null,
      timeline: events.map((e) => ({
        id: e.id,
        eventType: e.eventType,
        actorType: e.actorType,
        actorId: e.actorId,
        createdAt: e.createdAt,
        notes: e.notes,
        metadata: e.metadata,
      })),
    };
  }

  const lot = await prisma.rawMaterialLot.findUnique({
    where: { traceId },
    include: {
      producer: { include: { profile: true } },
    },
  });

  if (lot) {
    const events = await prisma.chainEvent.findMany({
      where: { traceId },
      orderBy: { createdAt: 'asc' },
    });

    return {
      kind: 'RAW_MATERIAL_LOT' as const,
      product: null,
      manufacturer: null,
      producers: [
        {
          lot: {
            traceId: lot.traceId,
            lotNumber: lot.lotNumber,
            materialName: lot.materialName,
            materialCategory: lot.materialCategory,
            quantity: lot.quantity,
            unit: lot.unit,
            status: lot.status,
            qrCodeUrl: lot.qrCodeUrl,
          },
          producer: lot.producer.profile
            ? {
                id: lot.producer.id,
                businessName: lot.producer.profile.businessName,
                producerType: lot.producer.profile.producerType,
                city: lot.producer.profile.city,
                state: lot.producer.profile.state,
              }
            : { id: lot.producer.id },
        },
      ],
      shipments: [],
      warehouses: [],
      retailer: null,
      timeline: events.map((e) => ({
        id: e.id,
        eventType: e.eventType,
        actorType: e.actorType,
        actorId: e.actorId,
        createdAt: e.createdAt,
        notes: e.notes,
        metadata: e.metadata,
      })),
      notice:
        'This trace is a producer raw-material lot. Consumer-facing packaging should be scanned via the final production batch trace on the retail package.',
    };
  }

  throw new Error('Trace not found');
};
