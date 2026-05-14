import { Router } from 'express';
import { retailerController } from './retailer.controller';
import { authenticate, requireEntityType } from '../../middleware/auth';
import { requireProfile } from '../../middleware/requireProfile';
import { requireVerified } from '../../middleware/requireVerified';

const router = Router();

// ─────────────────────────────────────────
// PUBLIC ROUTES (Auth)
// ─────────────────────────────────────────

// POST /api/retailer/register
router.post('/register', (req, res) => retailerController.register(req, res));

// POST /api/retailer/login
router.post('/login', (req, res) => retailerController.login(req, res));

// POST /api/retailer/refresh
router.post('/refresh', (req, res) => retailerController.refresh(req, res));

// POST /api/retailer/logout
router.post('/logout', (req, res) => retailerController.logout(req, res));

// ─────────────────────────────────────────
// PROTECTED ROUTES (require authentication)
// ─────────────────────────────────────────

// GET /api/retailer/me
router.get('/me', authenticate, requireEntityType('RETAILER'), (req, res) =>
  retailerController.getMe(req, res)
);

// PUT /api/retailer/me/password
router.put('/me/password', authenticate, requireEntityType('RETAILER'), (req, res) =>
  retailerController.updatePassword(req, res)
);

// ─────────────────────────────────────────
// PROFILE ROUTES
// ─────────────────────────────────────────

// POST /api/retailer/me/profile
router.post('/me/profile', authenticate, requireEntityType('RETAILER'), (req, res) =>
  retailerController.createProfile(req, res)
);

// PUT /api/retailer/me/profile
router.put('/me/profile', authenticate, requireEntityType('RETAILER'), (req, res) =>
  retailerController.updateProfile(req, res)
);

// GET /api/retailer/me/profile
router.get('/me/profile', authenticate, requireEntityType('RETAILER'), (req, res) =>
  retailerController.getProfile(req, res)
);

// ─────────────────────────────────────────
// RETAIL STORE ROUTES
// ─────────────────────────────────────────

// GET /api/retailer/me/stores
router.get(
  '/me/stores',
  authenticate,
  requireEntityType('RETAILER'),
  requireProfile,
  (req, res) => retailerController.getStores(req, res)
);

// POST /api/retailer/me/stores
router.post(
  '/me/stores',
  authenticate,
  requireEntityType('RETAILER'),
  requireProfile,
  (req, res) => retailerController.createStore(req, res)
);

// GET /api/retailer/me/stores/:id
router.get(
  '/me/stores/:id',
  authenticate,
  requireEntityType('RETAILER'),
  requireProfile,
  (req, res) => retailerController.getStore(req, res)
);

// PUT /api/retailer/me/stores/:id
router.put(
  '/me/stores/:id',
  authenticate,
  requireEntityType('RETAILER'),
  requireProfile,
  (req, res) => retailerController.updateStore(req, res)
);

// DELETE /api/retailer/me/stores/:id
router.delete(
  '/me/stores/:id',
  authenticate,
  requireEntityType('RETAILER'),
  requireProfile,
  (req, res) => retailerController.deleteStore(req, res)
);

router.post(
  '/me/receipts',
  authenticate,
  requireEntityType('RETAILER'),
  requireProfile,
  requireVerified,
  (req, res) => retailerController.receiveReceipt(req, res)
);
router.post(
  '/me/stores/:id/stock',
  authenticate,
  requireEntityType('RETAILER'),
  requireProfile,
  requireVerified,
  (req, res) => retailerController.shelfStock(req, res)
);

export default router;
