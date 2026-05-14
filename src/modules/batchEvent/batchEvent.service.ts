import prisma from '../../config/db';
import { EntityType } from '../../utils/jwt';
import {
  assertCurrentOwnerOrAdmin,
  resolveTraceSubject,
} from '../../lib/chainOwnership';

interface EntityInfo {
  id: string;
  entityType: EntityType;
  email: string;
  isProfileComplete: boolean;
  verificationStatus: string;
}

export interface CreateChainEventInput {
  traceId: string;
  eventType: string;
  locationType?: string;
  locationId?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  productionBatchId?: string | null;
}

/**
 * Append-only chain event. Only the current asset owner or admin may record.
 */
export const createChainEvent = async (
  entity: EntityInfo,
  data: CreateChainEventInput,
) => {
  const subject = await resolveTraceSubject(data.traceId);
  if (!subject) {
    throw new Error('Trace not found');
  }

  assertCurrentOwnerOrAdmin(entity, subject);

  const productionBatchId =
    data.productionBatchId !== undefined
      ? data.productionBatchId
      : subject.kind === 'PRODUCTION_BATCH'
        ? subject.id
        : null;

  const event = await prisma.chainEvent.create({
    data: {
      traceId: data.traceId,
      productionBatchId,
      actorType: entity.entityType,
      actorId: entity.id,
      eventType: data.eventType,
      locationType: data.locationType,
      locationId: data.locationId,
      notes: data.notes,
      metadata: data.metadata === undefined ? undefined : (data.metadata as object),
    },
  });

  return event;
};

export const getChainEventsByTraceId = async (traceId: string) => {
  const subject = await resolveTraceSubject(traceId);
  if (!subject) {
    throw new Error('Trace not found');
  }

  const events = await prisma.chainEvent.findMany({
    where: { traceId },
    orderBy: { createdAt: 'asc' },
  });

  return {
    traceId,
    subjectKind: subject.kind,
    totalEvents: events.length,
    events,
  };
};

export const getChainEventById = async (eventId: string) => {
  const event = await prisma.chainEvent.findUnique({
    where: { id: eventId },
  });

  if (!event) {
    throw new Error('Event not found');
  }

  return event;
};
