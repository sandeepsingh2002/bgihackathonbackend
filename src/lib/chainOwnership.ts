import prisma from '../config/db';
import { EntityType } from '../utils/jwt';

export type TraceSubject =
  | { kind: 'PRODUCTION_BATCH'; id: string; traceId: string; currentOwnerType: string; currentOwnerId: string }
  | { kind: 'RAW_MATERIAL_LOT'; id: string; traceId: string; currentOwnerType: string; currentOwnerId: string }
  | { kind: 'PRODUCT'; id: string; traceId: string; ownerType: string; ownerId: string };

export async function resolveTraceSubject(traceId: string): Promise<TraceSubject | null> {
  const batch = await prisma.productionBatch.findUnique({
    where: { traceId },
    select: {
      id: true,
      traceId: true,
      currentOwnerType: true,
      currentOwnerId: true,
    },
  });
  if (batch) {
    return {
      kind: 'PRODUCTION_BATCH',
      id: batch.id,
      traceId: batch.traceId,
      currentOwnerType: batch.currentOwnerType,
      currentOwnerId: batch.currentOwnerId,
    };
  }

  const lot = await prisma.rawMaterialLot.findUnique({
    where: { traceId },
    select: {
      id: true,
      traceId: true,
      currentOwnerType: true,
      currentOwnerId: true,
    },
  });
  if (lot) {
    return {
      kind: 'RAW_MATERIAL_LOT',
      id: lot.id,
      traceId: lot.traceId,
      currentOwnerType: lot.currentOwnerType,
      currentOwnerId: lot.currentOwnerId,
    };
  }

  const product = await prisma.product.findUnique({
    where: { traceId },
    select: {
      id: true,
      traceId: true,
      manufacturerId: true,
      producerId: true,
    },
  });
  if (product) {
    const ownerType = product.manufacturerId
      ? 'MANUFACTURER'
      : product.producerId
        ? 'PRODUCER'
        : '';
    const ownerId = product.manufacturerId || product.producerId || '';
    if (!ownerId) return null;
    return {
      kind: 'PRODUCT',
      id: product.id,
      traceId: product.traceId,
      ownerType,
      ownerId,
    };
  }

  return null;
}

export function assertCurrentOwnerOrAdmin(
  entity: { id: string; entityType: EntityType },
  subject: TraceSubject,
): void {
  if (entity.entityType === 'ADMIN') return;

  if (subject.kind === 'PRODUCT') {
    if (entity.entityType === subject.ownerType && entity.id === subject.ownerId) return;
    throw new Error('Only the current owner or admin can perform this action');
  }

  if (
    entity.entityType === subject.currentOwnerType &&
    entity.id === subject.currentOwnerId
  ) {
    return;
  }

  throw new Error('Only the current owner or admin can perform this action');
}

export function assertActorMatches(
  entity: { id: string; entityType: EntityType },
  actorType: string,
  actorId: string,
): void {
  if (entity.entityType === 'ADMIN') return;
  if (entity.entityType === actorType && entity.id === actorId) return;
  throw new Error('Actor mismatch for this operation');
}
