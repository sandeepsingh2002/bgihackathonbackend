import { Router } from 'express';
import { distributorController } from './distributor.controller';
import { authenticate, requireEntityType } from '../../middleware/auth';
import { requireProfile } from '../../middleware/requireProfile';
import { requireVerified } from '../../middleware/requireVerified';

const router = Router();

// ─────────────────────────────────────────
// PUBLIC ROUTES (Auth)
// ─────────────────────────────────────────

// POST /api/distributor/register
router.post('/register', (req, res) => distributorController.register(req, res));

// POST /api/distributor/login
router.post('/login', (req, res) => distributorController.login(req, res));

// POST /api/distributor/refresh
router.post('/refresh', (req, res) => distributorController.refresh(req, res));

// POST /api/distributor/logout
router.post('/logout', (req, res) => distributorController.logout(req, res));

// ─────────────────────────────────────────
// PROTECTED ROUTES (require authentication)
// ─────────────────────────────────────────

// GET /api/distributor/me
router.get('/me', authenticate, requireEntityType('DISTRIBUTOR'), (req, res) =>
  distributorController.getMe(req, res)
);

// PUT /api/distributor/me/password
router.put('/me/password', authenticate, requireEntityType('DISTRIBUTOR'), (req, res) =>
  distributorController.updatePassword(req, res)
);

// ─────────────────────────────────────────
// PROFILE ROUTES
// ─────────────────────────────────────────

// POST /api/distributor/me/profile
router.post('/me/profile', authenticate, requireEntityType('DISTRIBUTOR'), (req, res) =>
  distributorController.createProfile(req, res)
);

// PUT /api/distributor/me/profile
router.put('/me/profile', authenticate, requireEntityType('DISTRIBUTOR'), (req, res) =>
  distributorController.updateProfile(req, res)
);

// GET /api/distributor/me/profile
router.get('/me/profile', authenticate, requireEntityType('DISTRIBUTOR'), (req, res) =>
  distributorController.getProfile(req, res)
);

// ─────────────────────────────────────────
// WAREHOUSE ROUTES
// ─────────────────────────────────────────

// GET /api/distributor/me/warehouses
router.get(
  '/me/warehouses',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.getWarehouses(req, res)
);

// POST /api/distributor/me/warehouses
router.post(
  '/me/warehouses',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.createWarehouse(req, res)
);

// GET /api/distributor/me/warehouses/:id
router.get(
  '/me/warehouses/:id',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.getWarehouse(req, res)
);

// PUT /api/distributor/me/warehouses/:id
router.put(
  '/me/warehouses/:id',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.updateWarehouse(req, res)
);

// DELETE /api/distributor/me/warehouses/:id
router.delete(
  '/me/warehouses/:id',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.deleteWarehouse(req, res)
);

// ─────────────────────────────────────────
// STORAGE CONDITION ROUTES
// ─────────────────────────────────────────

// POST /api/distributor/me/warehouses/:id/conditions
router.post(
  '/me/warehouses/:id/conditions',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.logStorageCondition(req, res)
);

// GET /api/distributor/me/warehouses/:id/conditions
router.get(
  '/me/warehouses/:id/conditions',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.getStorageConditions(req, res)
);

router.post(
  '/me/vehicles',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  requireVerified,
  (req, res) => distributorController.createVehicle(req, res)
);
router.get(
  '/me/vehicles',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.listVehicles(req, res)
);
router.post(
  '/me/shipments',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  requireVerified,
  (req, res) => distributorController.createShipment(req, res)
);
router.get(
  '/me/shipments',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  (req, res) => distributorController.listShipments(req, res)
);
router.post(
  '/me/shipments/:id/dispatch',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  requireVerified,
  (req, res) => distributorController.dispatchShipment(req, res)
);
router.post(
  '/me/shipments/:id/receive',
  authenticate,
  requireEntityType('DISTRIBUTOR'),
  requireProfile,
  requireVerified,
  (req, res) => distributorController.receiveShipment(req, res)
);

export default router;
