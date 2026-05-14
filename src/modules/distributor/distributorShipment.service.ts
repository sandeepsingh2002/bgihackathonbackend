import prisma from '../../config/db';
import { Prisma } from '@prisma/client';
import { generateShipmentCode } from '../../utils/traceId';

export interface ShipmentItemDto {
  traceId: string;
  itemType: string;
  quantity: number;
}

async function transferProductionBatchCustody(
  tx: Prisma.TransactionClient,
  item: { traceId: string; quantity: number },
  fromType: string,
  fromId: string,
  toType: string,
  toId: string,
  shipmentCode: string,
  shipmentId: string,
  actorType: string,
  actorId: string,
  receiveEventType: string,
) {
  const batch = await tx.productionBatch.findUnique({
    where: { traceId: item.traceId },
  });
  if (!batch) throw new Error(`Production batch not found for trace ${item.traceId}`);

  await tx.productionBatch.update({
    where: { id: batch.id },
    data: {
      currentOwnerType: toType,
      currentOwnerId: toId,
      status:
        toType === 'DISTRIBUTOR'
          ? 'IN_DISTRIBUTION'
          : toType === 'RETAILER'
            ? 'AT_RETAIL'
            : batch.status,
    },
  });

  await tx.inventoryItem.deleteMany({
    where: {
      traceId: item.traceId,
      ownerType: fromType,
      ownerId: fromId,
    },
  });

  await tx.inventoryItem.create({
    data: {
      ownerType: toType,
      ownerId: toId,
      traceId: item.traceId,
      itemType: 'PRODUCTION_BATCH',
      quantity: item.quantity,
      availableQuantity: item.quantity,
    },
  });

  await tx.chainEvent.create({
    data: {
      traceId: item.traceId,
      productionBatchId: batch.id,
      actorType,
      actorId,
      eventType: receiveEventType,
      notes: `Shipment ${shipmentCode} received`,
      metadata: { shipmentId },
    },
  });
}

/** Manufacturer → distributor (created by manufacturer). */
export const createManufacturerOutboundShipment = async (
  manufacturerId: string,
  data: { distributorId: string; items: ShipmentItemDto[]; vehicleId?: string | null },
) => {
  const distributor = await prisma.distributor.findUnique({
    where: { id: data.distributorId },
  });
  if (!distributor) throw new Error('Distributor not found');

  for (const it of data.items) {
    const batch = await prisma.productionBatch.findUnique({
      where: { traceId: it.traceId },
    });
    if (!batch || batch.manufacturerId !== manufacturerId) {
      throw new Error(`Unknown batch trace: ${it.traceId}`);
    }
    if (batch.currentOwnerType !== 'MANUFACTURER' || batch.currentOwnerId !== manufacturerId) {
      throw new Error(`You do not custody batch ${it.traceId}`);
    }
  }

  let vehicleId: string | null = data.vehicleId ?? null;
  if (vehicleId) {
    const v = await prisma.vehicle.findFirst({
      where: { id: vehicleId, distributorId: data.distributorId },
    });
    if (!v) throw new Error('Vehicle must belong to the receiving distributor');
  }

  const shipmentCode = generateShipmentCode();

  return prisma.$transaction(async (tx) => {
    const sh = await tx.shipment.create({
      data: {
        shipmentCode,
        senderType: 'MANUFACTURER',
        senderId: manufacturerId,
        receiverType: 'DISTRIBUTOR',
        receiverId: data.distributorId,
        status: 'PENDING',
        vehicleId,
      },
    });
    for (const it of data.items) {
      await tx.shipmentItem.create({
        data: {
          shipmentId: sh.id,
          traceId: it.traceId,
          itemType: it.itemType,
          quantity: it.quantity,
        },
      });
    }
    return tx.shipment.findUnique({
      where: { id: sh.id },
      include: { items: true, vehicle: true },
    });
  });
};

export const manufacturerDispatchShipment = async (
  manufacturerId: string,
  shipmentId: string,
) => {
  const shipment = await prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { items: true },
  });
  if (!shipment) throw new Error('Shipment not found');
  if (shipment.senderType !== 'MANUFACTURER' || shipment.senderId !== manufacturerId) {
    throw new Error('Only the sending manufacturer can dispatch');
  }
  if (shipment.status !== 'PENDING') throw new Error('Invalid shipment status');

  await prisma.$transaction(async (tx) => {
    for (const item of shipment.items) {
      const batch = await tx.productionBatch.findUnique({
        where: { traceId: item.traceId },
      });
      if (batch) {
        await tx.chainEvent.create({
          data: {
            traceId: item.traceId,
            productionBatchId: batch.id,
            actorType: 'MANUFACTURER',
            actorId: manufacturerId,
            eventType: 'MANUFACTURER_DISPATCHED',
            notes: `Shipment ${shipment.shipmentCode} dispatched`,
            metadata: { shipmentId: shipment.id },
          },
        });
      }
    }

    await tx.shipment.update({
      where: { id: shipmentId },
      data: { status: 'DISPATCHED', dispatchedAt: new Date() },
    });
  });

  return prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { items: true, vehicle: true },
  });
};

/** Distributor → retailer. */
export const createDistributorToRetailerShipment = async (
  distributorId: string,
  data: { retailerId: string; items: ShipmentItemDto[]; vehicleId?: string | null },
) => {
  const retailer = await prisma.retailer.findUnique({ where: { id: data.retailerId } });
  if (!retailer) throw new Error('Retailer not found');

  let vehicleId: string | null = data.vehicleId ?? null;
  if (vehicleId) {
    const v = await prisma.vehicle.findFirst({
      where: { id: vehicleId, distributorId },
    });
    if (!v) throw new Error('Vehicle not found for this distributor');
  }

  for (const it of data.items) {
    const batch = await prisma.productionBatch.findUnique({
      where: { traceId: it.traceId },
    });
    if (!batch) throw new Error(`Unknown trace: ${it.traceId}`);
    if (batch.currentOwnerType !== 'DISTRIBUTOR' || batch.currentOwnerId !== distributorId) {
      throw new Error(`Batch ${it.traceId} is not in your distributor inventory`);
    }
  }

  const shipmentCode = generateShipmentCode();

  return prisma.$transaction(async (tx) => {
    const sh = await tx.shipment.create({
      data: {
        shipmentCode,
        senderType: 'DISTRIBUTOR',
        senderId: distributorId,
        receiverType: 'RETAILER',
        receiverId: data.retailerId,
        status: 'PENDING',
        vehicleId,
      },
    });
    for (const it of data.items) {
      await tx.shipmentItem.create({
        data: {
          shipmentId: sh.id,
          traceId: it.traceId,
          itemType: it.itemType,
          quantity: it.quantity,
        },
      });
    }
    return tx.shipment.findUnique({
      where: { id: sh.id },
      include: { items: true, vehicle: true },
    });
  });
};

export const dispatchShipmentBySender = async (
  senderType: string,
  senderId: string,
  shipmentId: string,
) => {
  const shipment = await prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { items: true },
  });
  if (!shipment) throw new Error('Shipment not found');
  if (shipment.senderType !== senderType || shipment.senderId !== senderId) {
    throw new Error('Only the sender can dispatch');
  }
  if (shipment.status !== 'PENDING') throw new Error('Invalid shipment status');

  await prisma.shipment.update({
    where: { id: shipmentId },
    data: { status: 'DISPATCHED', dispatchedAt: new Date() },
  });

  if (senderType === 'DISTRIBUTOR') {
    await prisma.$transaction(async (tx) => {
      for (const item of shipment.items) {
        const batch = await tx.productionBatch.findUnique({
          where: { traceId: item.traceId },
        });
        if (batch) {
          await tx.chainEvent.create({
            data: {
              traceId: item.traceId,
              productionBatchId: batch.id,
              actorType: 'DISTRIBUTOR',
              actorId: senderId,
              eventType: 'DISTRIBUTOR_DISPATCHED',
              notes: `Shipment ${shipment.shipmentCode} dispatched`,
              metadata: { shipmentId: shipment.id },
            },
          });
        }
      }
    });
  }

  return prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { items: true, vehicle: true },
  });
};

export const confirmShipmentReceipt = async (
  receiverType: string,
  receiverId: string,
  shipmentId: string,
) => {
  const shipment = await prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { items: true },
  });
  if (!shipment) throw new Error('Shipment not found');
  if (shipment.receiverType !== receiverType || shipment.receiverId !== receiverId) {
    throw new Error('Only the designated receiver can confirm receipt');
  }
  if (shipment.status !== 'DISPATCHED') {
    throw new Error('Shipment must be dispatched before receipt');
  }

  await prisma.$transaction(async (tx) => {
    for (const item of shipment.items) {
      if (item.itemType === 'PRODUCTION_BATCH') {
        await transferProductionBatchCustody(
          tx,
          item,
          shipment.senderType,
          shipment.senderId,
          shipment.receiverType,
          shipment.receiverId,
          shipment.shipmentCode,
          shipment.id,
          receiverType,
          receiverId,
          receiverType === 'DISTRIBUTOR'
            ? 'DISTRIBUTOR_RECEIVED'
            : 'RETAILER_RECEIVED',
        );
      }
    }

    await tx.shipment.update({
      where: { id: shipmentId },
      data: { status: 'DELIVERED', deliveredAt: new Date() },
    });
  });

  return prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { items: true, vehicle: true },
  });
};

export const listDistributorShipments = async (distributorId: string) => {
  return prisma.shipment.findMany({
    where: {
      OR: [
        { receiverType: 'DISTRIBUTOR', receiverId: distributorId },
        { senderType: 'DISTRIBUTOR', senderId: distributorId },
      ],
    },
    orderBy: { createdAt: 'desc' },
    include: { items: true, vehicle: true },
  });
};

export const createVehicle = async (
  distributorId: string,
  data: {
    vehicleNumber: string;
    vehicleType: string;
    driverName?: string;
    driverPhone?: string;
    coldChainEnabled?: boolean;
  },
) => {
  return prisma.vehicle.create({
    data: {
      distributorId,
      vehicleNumber: data.vehicleNumber,
      vehicleType: data.vehicleType,
      driverName: data.driverName,
      driverPhone: data.driverPhone,
      coldChainEnabled: data.coldChainEnabled ?? false,
    },
  });
};

export const listVehicles = async (distributorId: string) => {
  return prisma.vehicle.findMany({
    where: { distributorId },
    orderBy: { createdAt: 'desc' },
  });
};
