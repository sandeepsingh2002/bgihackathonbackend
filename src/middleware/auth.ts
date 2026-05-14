import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, JwtPayload, EntityType } from '../utils/jwt';
import prisma from '../config/db';

export interface AuthenticatedRequest extends Request {
  entity?: {
    id: string;
    entityType: EntityType;
    email: string;
    isProfileComplete: boolean;
    verificationStatus: string;
  };
}

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'No token provided' });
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
          (entity as any).isProfileComplete = true; // Consumers don't need profile completion
          (entity as any).verificationStatus = 'VERIFIED'; // Consumers don't need verification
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
        res.status(401).json({ error: 'Invalid entity type' });
        return;
    }

    if (!entity) {
      res.status(401).json({ error: 'Entity not found' });
      return;
    }

    req.entity = {
      id: entity.id,
      entityType: payload.entityType,
      email: entity.email,
      isProfileComplete: (entity as any).isProfileComplete,
      verificationStatus: (entity as any).verificationStatus,
    };

    next();
  } catch (error: any) {
    res.status(401).json({ error: error.message || 'Authentication failed' });
  }
};

export const requireEntityType = (...allowedTypes: EntityType[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.entity) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    if (!allowedTypes.includes(req.entity.entityType)) {
      res.status(403).json({ error: 'Access denied for your entity type' });
      return;
    }

    next();
  };
};
