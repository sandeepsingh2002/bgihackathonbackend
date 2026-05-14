import { Response, NextFunction } from 'express';
import { verifyAccessToken, JwtPayload } from '../utils/jwt';
import prisma from '../config/db';
import { AuthenticatedRequest } from './auth';

/**
 * Optional authentication middleware
 * Attempts to authenticate the request but doesn't fail if no token is provided
 * Sets req.entity if authentication succeeds
 */
export const optionalAuth = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    // No token provided - continue without authentication
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }

    const token = authHeader.substring(7);
    const payload: JwtPayload = verifyAccessToken(token);

    // Fetch entity details based on entityType
    let entity;
    switch (payload.entityType) {
      case 'PRODUCER':
        entity = await prisma.producer.findUnique({
          where: { id: payload.sub },
          select: { id: true, email: true, isProfileComplete: true, verificationStatus: true },
        });
        break;
      case 'MANUFACTURER':
        entity = await prisma.manufacturer.findUnique({
          where: { id: payload.sub },
          select: { id: true, email: true, isProfileComplete: true, verificationStatus: true },
        });
        break;
      case 'DISTRIBUTOR':
        entity = await prisma.distributor.findUnique({
          where: { id: payload.sub },
          select: { id: true, email: true, isProfileComplete: true, verificationStatus: true },
        });
        break;
      case 'RETAILER':
        entity = await prisma.retailer.findUnique({
          where: { id: payload.sub },
          select: { id: true, email: true, isProfileComplete: true, verificationStatus: true },
        });
        break;
      case 'CONSUMER':
        entity = await prisma.consumer.findUnique({
          where: { id: payload.sub },
          select: { id: true, email: true },
        });
        if (entity) {
          (entity as any).isProfileComplete = true;
          (entity as any).verificationStatus = 'VERIFIED';
        }
        break;
      case 'ADMIN':
        entity = await prisma.admin.findUnique({
          where: { id: payload.sub },
          select: { id: true, email: true, name: true },
        });
        if (entity) {
          (entity as any).isProfileComplete = true;
          (entity as any).verificationStatus = 'VERIFIED';
        }
        break;
      default:
        // Invalid entity type - continue without authentication
        next();
        return;
    }

    if (entity) {
      req.entity = {
        id: entity.id,
        entityType: payload.entityType,
        email: entity.email,
        isProfileComplete: (entity as any).isProfileComplete,
        verificationStatus: (entity as any).verificationStatus,
      };
    }

    next();
  } catch (error: any) {
    // Authentication failed - continue without authentication
    next();
  }
};
