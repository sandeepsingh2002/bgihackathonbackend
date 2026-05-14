import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';

export const requireVerified = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.entity) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  // Skip for consumers and admins
  if (req.entity.entityType === 'CONSUMER' || req.entity.entityType === 'ADMIN') {
    next();
    return;
  }

  if (req.entity.verificationStatus !== 'VERIFIED') {
    res.status(403).json({
      error: 'Account not verified',
      message: 'Your account is pending admin verification',
      verificationStatus: req.entity.verificationStatus,
    });
    return;
  }

  next();
};
