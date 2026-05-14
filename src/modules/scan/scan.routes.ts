import { Router } from 'express';
import * as scanController from './scan.controller';
import { optionalAuth } from '../../middleware/optionalAuth';

const router = Router();

// Public scan endpoints - optional authentication
router.get(
  '/scan/:uniqueProductId',
  optionalAuth,
  scanController.scanProduct
);

router.post(
  '/scan/:uniqueProductId/log',
  optionalAuth,
  scanController.logScan
);

export default router;
