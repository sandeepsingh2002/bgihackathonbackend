import { Router } from 'express';
import * as manufacturerController from './manufacturer.controller';
import { authenticate } from '../../middleware/auth';
import { requireProfile } from '../../middleware/requireProfile';
import { requireVerified } from '../../middleware/requireVerified';

const router = Router();

// Public routes - Authentication
router.post('/register', manufacturerController.register);
router.post('/login', manufacturerController.login);
router.post('/refresh', manufacturerController.refreshToken);

// Protected routes - Authentication required
router.post('/logout', authenticate, manufacturerController.logout);
router.get('/me', authenticate, manufacturerController.getAccount);
router.patch('/me/password', authenticate, manufacturerController.changePassword);

// Profile routes - Authentication required
router.post('/me/profile', authenticate, manufacturerController.createProfile);
router.get('/me/profile', authenticate, manufacturerController.getProfile);
router.patch('/me/profile', authenticate, manufacturerController.updateProfile);

// Product routes - Authentication, profile, and verification required
router.post(
  '/me/products',
  authenticate,
  requireProfile,
  requireVerified,
  manufacturerController.createProduct
);

// Product routes - Authentication required only
router.get('/me/products', authenticate, manufacturerController.listProducts);
router.get('/me/products/:id', authenticate, manufacturerController.getProduct);
router.patch('/me/products/:id', authenticate, manufacturerController.updateProduct);
router.patch('/me/products/:id/status', authenticate, manufacturerController.updateProductStatus);
router.delete('/me/products/:id', authenticate, manufacturerController.deleteProduct);
router.get('/me/products/:id/qr', authenticate, manufacturerController.getProductQRCode);
router.get('/me/products/:id/timeline', authenticate, manufacturerController.getProductTimeline);

router.post(
  '/me/receipts',
  authenticate,
  requireProfile,
  requireVerified,
  manufacturerController.receiveReceipts,
);
router.post(
  '/me/production-batches',
  authenticate,
  requireProfile,
  requireVerified,
  manufacturerController.createProductionBatchHandler,
);
router.get(
  '/me/production-batches',
  authenticate,
  manufacturerController.listProductionBatchesHandler,
);
router.get(
  '/me/production-batches/:id',
  authenticate,
  manufacturerController.getProductionBatchDetail,
);
router.post(
  '/me/production-batches/:id/generate-qr',
  authenticate,
  requireProfile,
  requireVerified,
  manufacturerController.generateProductionBatchQrHandler,
);
router.post(
  '/me/shipments',
  authenticate,
  requireProfile,
  requireVerified,
  manufacturerController.createManufacturerShipmentHandler,
);
router.post(
  '/me/shipments/:id/dispatch',
  authenticate,
  requireProfile,
  requireVerified,
  manufacturerController.dispatchManufacturerShipmentHandler,
);

export default router;
