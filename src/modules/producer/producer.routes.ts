import { Router } from 'express';
import * as producerController from './producer.controller';
import { authenticate } from '../../middleware/auth';
import { requireProfile } from '../../middleware/requireProfile';
import { requireVerified } from '../../middleware/requireVerified';

const router = Router();

// Public routes
router.post('/register', producerController.register);
router.post('/login', producerController.login);
router.post('/refresh', producerController.refreshToken);

// Protected routes - require authentication
router.post('/logout', authenticate, producerController.logout);
router.get('/me', authenticate, producerController.getAccount);
router.patch('/me/password', authenticate, producerController.changePassword);

// Profile routes - require authentication
router.post('/me/profile', authenticate, producerController.createProfile);
router.get('/me/profile', authenticate, producerController.getProfile);
router.patch('/me/profile', authenticate, producerController.updateProfile);

// Raw material lots — traceable lots
router.post(
  '/me/raw-material-lots',
  authenticate,
  requireProfile,
  requireVerified,
  producerController.createRawMaterialLot,
);
router.get(
  '/me/raw-material-lots',
  authenticate,
  requireProfile,
  requireVerified,
  producerController.listRawMaterialLots,
);
router.get(
  '/me/raw-material-lots/:id',
  authenticate,
  producerController.getRawMaterialLot,
);
router.patch(
  '/me/raw-material-lots/:id',
  authenticate,
  producerController.updateRawMaterialLot,
);
router.delete(
  '/me/raw-material-lots/:id',
  authenticate,
  producerController.deleteRawMaterialLot,
);

// Products routes - require auth, profile, and verified status for creation
router.post(
  '/me/products',
  authenticate,
  requireProfile,
  requireVerified,
  producerController.createProduct
);
router.get('/me/products', authenticate, producerController.listProducts);

export default router;
