import { Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../../middleware/auth";
import * as batchEventService from "./batchEvent.service";

const createEventSchema = z.object({
  traceId: z.string().min(3, "Invalid trace id"),
  eventType: z.string().min(1, "Event type is required"),
  locationType: z.string().optional(),
  locationId: z.string().optional(),
  notes: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
  productionBatchId: z.string().uuid().optional().nullable(),
});

export const createEvent = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    const validatedData = createEventSchema.parse(req.body);

    const event = await batchEventService.createChainEvent(
      req.entity,
      validatedData,
    );

    res.status(201).json({ event });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: "Validation error",
        details: error.errors,
      });
      return;
    }
    res.status(400).json({
      error: error.message || "Failed to create chain event",
    });
  }
};

export const getTraceTimeline = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    const traceId = Array.isArray(req.params.traceId)
      ? req.params.traceId[0]
      : req.params.traceId;

    const timeline = await batchEventService.getChainEventsByTraceId(traceId);

    res.status(200).json({
      traceId: timeline.traceId,
      events: timeline.events,
      totalEvents: timeline.totalEvents,
    });
  } catch (error: any) {
    res.status(404).json({
      error: error.message || "Failed to retrieve trace timeline",
    });
  }
};

export const getEventById = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    const eventId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const event = await batchEventService.getChainEventById(eventId);

    res.status(200).json({ event });
  } catch (error: any) {
    res.status(404).json({
      error: error.message || "Event not found",
    });
  }
};
