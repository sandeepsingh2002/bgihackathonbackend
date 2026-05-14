import { Router } from 'express';
import * as adminController from './admin.controller';
import { authenticate } from '../../middleware/auth';
import { requireEntityType } from '../../middleware/auth';

const router = Router();

// Public routes
router.post('/login', adminController.login);

// Protected admin routes - require admin authentication
router.get('/me', authenticate, requireEntityType('ADMIN'), adminController.getAccount);

// Producer management
router.get('/producers', authenticate, requireEntityType('ADMIN'), adminController.listProducers);
router.get('/producers/:id', authenticate, requireEntityType('ADMIN'), adminController.getProducerDetail);
router.patch('/producers/:id/verify', authenticate, requireEntityType('ADMIN'), adminController.verifyProducer);

// Manufacturer management
router.get('/manufacturers', authenticate, requireEntityType('ADMIN'), adminController.listManufacturers);
router.get('/manufacturers/:id', authenticate, requireEntityType('ADMIN'), adminController.getManufacturerDetail);
router.patch('/manufacturers/:id/verify', authenticate, requireEntityType('ADMIN'), adminController.verifyManufacturer);

// Distributor management
router.get('/distributors', authenticate, requireEntityType('ADMIN'), adminController.listDistributors);
router.get('/distributors/:id', authenticate, requireEntityType('ADMIN'), adminController.getDistributorDetail);
router.patch('/distributors/:id/verify', authenticate, requireEntityType('ADMIN'), adminController.verifyDistributor);

// Retailer management
router.get('/retailers', authenticate, requireEntityType('ADMIN'), adminController.listRetailers);
router.get('/retailers/:id', authenticate, requireEntityType('ADMIN'), adminController.getRetailerDetail);
router.patch('/retailers/:id/verify', authenticate, requireEntityType('ADMIN'), adminController.verifyRetailer);

// Product management
router.get('/products', authenticate, requireEntityType('ADMIN'), adminController.listProducts);
router.patch('/products/:id/recall', authenticate, requireEntityType('ADMIN'), adminController.recallProduct);

// Logs and events
router.get('/scanlogs', authenticate, requireEntityType('ADMIN'), adminController.getScanLogs);
router.get('/events', authenticate, requireEntityType('ADMIN'), adminController.getBatchEvents);

// Dashboard
router.get('/dashboard', authenticate, requireEntityType('ADMIN'), adminController.getDashboard);

export default router;
