import { Router } from 'express';
import * as batchEventController from './batchEvent.controller';
import { authenticate } from '../../middleware/auth';
import { requireProfile } from '../../middleware/requireProfile';
import { requireVerified } from '../../middleware/requireVerified';

const router = Router();

// All batch event routes require authentication, profile, and verified status
router.post(
  '/events',
  authenticate,
  requireProfile,
  requireVerified,
  batchEventController.createEvent
);

router.get(
  '/events/trace/:traceId',
  authenticate,
  batchEventController.getTraceTimeline,
);

router.get(
  '/events/:id',
  authenticate,
  batchEventController.getEventById
);

export default router;
