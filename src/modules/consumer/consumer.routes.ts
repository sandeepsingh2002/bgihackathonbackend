import { Router } from 'express';
import { consumerController } from './consumer.controller';
import { authenticate, requireEntityType } from '../../middleware/auth';

const router = Router();

// Public routes
router.post('/register', consumerController.register.bind(consumerController));
router.post('/login', consumerController.login.bind(consumerController));
router.post('/refresh', consumerController.refresh.bind(consumerController));

// Protected routes - require authentication and CONSUMER entity type
router.post(
  '/logout',
  authenticate,
  requireEntityType('CONSUMER'),
  consumerController.logout.bind(consumerController)
);

router.get(
  '/me',
  authenticate,
  requireEntityType('CONSUMER'),
  consumerController.getMe.bind(consumerController)
);

router.patch(
  '/me/password',
  authenticate,
  requireEntityType('CONSUMER'),
  consumerController.changePassword.bind(consumerController)
);

router.post(
  '/me/profile',
  authenticate,
  requireEntityType('CONSUMER'),
  consumerController.createProfile.bind(consumerController)
);

router.get(
  '/me/profile',
  authenticate,
  requireEntityType('CONSUMER'),
  consumerController.getProfile.bind(consumerController)
);

router.patch(
  '/me/profile',
  authenticate,
  requireEntityType('CONSUMER'),
  consumerController.updateProfile.bind(consumerController)
);

router.get(
  '/me/scans',
  authenticate,
  requireEntityType('CONSUMER'),
  consumerController.getScanHistory.bind(consumerController)
);

export default router;
