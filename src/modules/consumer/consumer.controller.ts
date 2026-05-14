import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { consumerService } from './consumer.service';
import { AuthenticatedRequest } from '../../middleware/auth';

// Validation schemas
const registerSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const createProfileSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  phone: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
});

const updateProfileSchema = z.object({
  fullName: z.string().min(1, 'Full name is required').optional(),
  phone: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
});

const scanHistoryQuerySchema = z.object({
  page: z.string().transform(Number).pipe(z.number().int().positive()).optional(),
  limit: z.string().transform(Number).pipe(z.number().int().positive().max(100)).optional(),
});

export class ConsumerController {
  async register(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedData = registerSchema.parse(req.body);
      const result = await consumerService.register(validatedData);

      res.status(201).json({
        message: 'Consumer registered successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedData = loginSchema.parse(req.body);
      const result = await consumerService.login(validatedData);

      res.status(200).json({
        message: 'Login successful',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedData = refreshSchema.parse(req.body);
      const result = await consumerService.refresh(validatedData.refreshToken);

      res.status(200).json({
        message: 'Token refreshed successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const refreshToken = req.body.refreshToken;
      const result = await consumerService.logout(req.entity.id, refreshToken);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async getMe(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const result = await consumerService.getMe(req.entity.id);

      res.status(200).json({
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const validatedData = changePasswordSchema.parse(req.body);
      const result = await consumerService.changePassword(req.entity.id, validatedData);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async createProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const validatedData = createProfileSchema.parse(req.body);
      const result = await consumerService.createProfile(req.entity.id, validatedData);

      res.status(201).json({
        message: 'Profile created successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const result = await consumerService.getProfile(req.entity.id);

      res.status(200).json({
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const validatedData = updateProfileSchema.parse(req.body);
      const result = await consumerService.updateProfile(req.entity.id, validatedData);

      res.status(200).json({
        message: 'Profile updated successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getScanHistory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }

      const validatedQuery = scanHistoryQuerySchema.parse(req.query);
      const page = validatedQuery.page || 1;
      const limit = validatedQuery.limit || 20;

      const result = await consumerService.getScanHistory(req.entity.id, page, limit);

      res.status(200).json({
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const consumerController = new ConsumerController();
