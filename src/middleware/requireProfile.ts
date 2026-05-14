import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';

export const requireProfile = (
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

  if (!req.entity.isProfileComplete) {
    res.status(403).json({
      error: 'Profile incomplete',
      message: 'Please complete your profile before accessing this resource',
    });
    return;
  }

  next();
};
