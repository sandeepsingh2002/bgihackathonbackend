import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../../middleware/auth';
import * as scanService from './scan.service';

// Validation schema for logging scans
const logScanSchema = z.object({
  geoLat: z.number().min(-90).max(90).optional(),
  geoLng: z.number().min(-180).max(180).optional(),
  deviceInfo: z.string().optional(),
  scannerRole: z
    .enum(['PRODUCER', 'MANUFACTURER', 'DISTRIBUTOR', 'RETAILER', 'CONSUMER', 'ADMIN'])
    .optional(),
});

/**
 * Public scan endpoint - get full product information
 * GET /scan/:uniqueProductId
 */
export const scanProduct = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const uniqueProductId = Array.isArray(req.params.uniqueProductId)
      ? req.params.uniqueProductId[0]
      : req.params.uniqueProductId;

    const result = await scanService.scanProduct(
      uniqueProductId,
      req.entity
        ? { id: req.entity.id, entityType: req.entity.entityType }
        : undefined,
    );

    res.status(200).json(result);
  } catch (error: any) {
    res.status(404).json({
      error: error.message || 'Product not found',
    });
  }
};

/**
 * Log a scan event
 * POST /scan/:uniqueProductId/log
 */
export const logScan = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const uniqueProductId = Array.isArray(req.params.uniqueProductId)
      ? req.params.uniqueProductId[0]
      : req.params.uniqueProductId;

    const validatedData = logScanSchema.parse(req.body);

    // Get authenticated entity if available (optional auth)
    const entityId = req.entity?.id;
    const entityType = req.entity?.entityType;

    const scanLog = await scanService.logProductScan(
      uniqueProductId,
      {
        entityId,
        entityType,
        ...validatedData,
      }
    );

    res.status(201).json(scanLog);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: error.errors,
      });
      return;
    }
    res.status(400).json({
      error: error.message || 'Failed to log scan',
    });
  }
};
