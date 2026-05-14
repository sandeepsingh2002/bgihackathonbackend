import prisma from '../../config/db';
import { confirmShipmentReceipt } from '../distributor/distributorShipment.service';

export const receiveRetailerInbound = async (
  retailerId: string,
  shipmentId: string,
) => {
  return confirmShipmentReceipt('RETAILER', retailerId, shipmentId);
};

/** Record retailer receipt of stock (alias for inbound shipment confirm). */
export const receiveRetailerStockShipment = receiveRetailerInbound;

/**
 * Move inventoried batch quantity to a store shelf (location metadata on inventory).
 */
export const shelfStockAtStore = async (
  retailerId: string,
  storeId: string,
  data: { traceId: string; quantity: number },
) => {
  const store = await prisma.retailStore.findFirst({
    where: { id: storeId, retailerId },
  });
  if (!store) throw new Error('Store not found');

  const inv = await prisma.inventoryItem.findFirst({
    where: {
      ownerType: 'RETAILER',
      ownerId: retailerId,
      traceId: data.traceId,
    },
  });
  if (!inv) throw new Error('Inventory not found for this trace');
  if (data.quantity <= 0 || data.quantity > inv.availableQuantity) {
    throw new Error('Invalid shelf quantity');
  }

  const batch = await prisma.productionBatch.findUnique({
    where: { traceId: data.traceId },
  });

  await prisma.$transaction(async (tx) => {
    const next = inv.availableQuantity - data.quantity;
    if (next === 0) {
      await tx.inventoryItem.delete({ where: { id: inv.id } });
    } else {
      await tx.inventoryItem.update({
        where: { id: inv.id },
        data: {
          availableQuantity: next,
          quantity: next,
        },
      });
    }

    await tx.inventoryItem.create({
      data: {
        ownerType: 'RETAILER',
        ownerId: retailerId,
        traceId: data.traceId,
        itemType: 'PRODUCTION_BATCH',
        quantity: data.quantity,
        availableQuantity: data.quantity,
        storeId,
      },
    });

    if (batch) {
      await tx.chainEvent.create({
        data: {
          traceId: data.traceId,
          productionBatchId: batch.id,
          actorType: 'RETAILER',
          actorId: retailerId,
          eventType: 'RETAILER_SHELVED',
          locationType: 'RETAIL_STORE',
          locationId: storeId,
          notes: `Stock placed on shelf at ${store.storeName}`,
        },
      });
    }
  });

  return { ok: true, traceId: data.traceId, storeId };
};
