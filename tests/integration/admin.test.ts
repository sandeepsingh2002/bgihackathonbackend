import request from 'supertest';
import app from '../../src/app';
import {
  prisma,
  cleanupDatabase,
  createTestAdmin,
  createTestProducer,
  createTestManufacturer,
  createTestProduct,
  generateTestAccessToken,
} from '../helpers/testHelpers';
import { generateProductTraceId } from '../../src/utils/traceId';

describe('Admin Integration Tests', () => {
  beforeAll(async () => {
    await cleanupDatabase();
  });

  afterAll(async () => {
    await cleanupDatabase();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await cleanupDatabase();
  });

  // =====================================
  // Admin Account Tests
  // =====================================

  describe('GET /api/v1/admin/me', () => {
    it('should get authenticated admin account', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      const response = await request(app)
        .get('/api/v1/admin/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(admin.id);
      expect(response.body.data.email).toBe(admin.email);
      expect(response.body.data.isSuperAdmin).toBe(true);
    });

    it('should reject non-admin access', async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, 'PRODUCER');

      const response = await request(app)
        .get('/api/v1/admin/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });

  // =====================================
  // Producer Verification Tests
  // =====================================

  describe('GET /api/v1/admin/producers', () => {
    it('should list all producers', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      // Create multiple producers
      await createTestProducer();
      await prisma.producer.create({
        data: {
          email: `producer2.${Date.now()}@example.com`,
          passwordHash: 'hash',
          verificationStatus: 'PENDING',
        },
      });

      const response = await request(app)
        .get('/api/v1/admin/producers')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it('should filter producers by verification status', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      await createTestProducer(); // VERIFIED
      await prisma.producer.create({
        data: {
          email: `pending.${Date.now()}@example.com`,
          passwordHash: 'hash',
          verificationStatus: 'PENDING',
        },
      });

      const response = await request(app)
        .get('/api/v1/admin/producers?verificationStatus=PENDING')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.every((p: any) => p.verificationStatus === 'PENDING')).toBe(true);
    });
  });

  describe('GET /api/v1/admin/producers/:id', () => {
    it('should get producer details', async () => {
      const admin = await createTestAdmin();
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      const response = await request(app)
        .get(`/api/v1/admin/producers/${producer.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(producer.id);
      expect(response.body.data).toHaveProperty('profile');
    });
  });

  describe('PATCH /api/v1/admin/producers/:id/verify', () => {
    it('should verify a producer', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      const producer = await prisma.producer.create({
        data: {
          email: `pending.${Date.now()}@example.com`,
          passwordHash: 'hash',
          verificationStatus: 'PENDING',
          isProfileComplete: true,
        },
      });

      await prisma.producerProfile.create({
        data: {
          producerId: producer.id,
          businessName: 'Test Farm',
          producerType: 'FARM',
          addressLine1: 'Test',
          city: 'Test',
          state: 'Test',
          pincode: '123456',
          contactPersonName: 'Test',
          contactPhone: '+91-9876543210',
        },
      });

      const response = await request(app)
        .patch(`/api/v1/admin/producers/${producer.id}/verify`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          action: 'VERIFIED',
          reason: 'Documents verified successfully',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.verificationStatus).toBe('VERIFIED');
    });

    it('should reject a producer', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      const producer = await prisma.producer.create({
        data: {
          email: `pending.${Date.now()}@example.com`,
          passwordHash: 'hash',
          verificationStatus: 'PENDING',
          isProfileComplete: true,
        },
      });

      await prisma.producerProfile.create({
        data: {
          producerId: producer.id,
          businessName: 'Incomplete Farm',
          producerType: 'FARM',
          addressLine1: 'Test',
          city: 'Test',
          state: 'Test',
          pincode: '123456',
          contactPersonName: 'Test',
          contactPhone: '+91-9876543210',
        },
      });

      const response = await request(app)
        .patch(`/api/v1/admin/producers/${producer.id}/verify`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          action: 'REJECTED',
          reason: 'Incomplete documentation',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.verificationStatus).toBe('REJECTED');
    });
  });

  // =====================================
  // Manufacturer Verification Tests
  // =====================================

  describe('GET /api/v1/admin/manufacturers', () => {
    it('should list all manufacturers', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      await createTestManufacturer();
      await prisma.manufacturer.create({
        data: {
          email: `manufacturer2.${Date.now()}@example.com`,
          passwordHash: 'hash',
          verificationStatus: 'PENDING',
        },
      });

      const response = await request(app)
        .get('/api/v1/admin/manufacturers')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('GET /api/v1/admin/manufacturers/:id', () => {
    it('should get manufacturer details', async () => {
      const admin = await createTestAdmin();
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      const response = await request(app)
        .get(`/api/v1/admin/manufacturers/${manufacturer.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(manufacturer.id);
    });
  });

  describe('PATCH /api/v1/admin/manufacturers/:id/verify', () => {
    it('should verify a manufacturer', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      const manufacturer = await prisma.manufacturer.create({
        data: {
          email: `pending.${Date.now()}@example.com`,
          passwordHash: 'hash',
          verificationStatus: 'PENDING',
          isProfileComplete: true,
        },
      });

      await prisma.manufacturerProfile.create({
        data: {
          manufacturerId: manufacturer.id,
          businessName: 'Test Manufacturing',
          manufacturerType: 'FOOD_PROCESSING',
          addressLine1: 'Test',
          city: 'Test',
          state: 'Test',
          pincode: '123456',
          contactPersonName: 'Test',
          contactPhone: '+91-9876543210',
        },
      });

      const response = await request(app)
        .patch(`/api/v1/admin/manufacturers/${manufacturer.id}/verify`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          action: 'VERIFIED',
          reason: 'All certifications valid',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.verificationStatus).toBe('VERIFIED');
    });
  });

  // =====================================
  // Distributor Management Tests
  // =====================================

  describe('GET /api/v1/admin/distributors', () => {
    it('should list all distributors', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      await prisma.distributor.createMany({
        data: [
          {
            email: `distributor1.${Date.now()}@example.com`,
            passwordHash: 'hash',
            verificationStatus: 'VERIFIED',
          },
          {
            email: `distributor2.${Date.now()}@example.com`,
            passwordHash: 'hash',
            verificationStatus: 'PENDING',
          },
        ],
      });

      const response = await request(app)
        .get('/api/v1/admin/distributors')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('PATCH /api/v1/admin/distributors/:id/verify', () => {
    it('should verify a distributor', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      const distributor = await prisma.distributor.create({
        data: {
          email: `pending.${Date.now()}@example.com`,
          passwordHash: 'hash',
          verificationStatus: 'PENDING',
          isProfileComplete: true,
        },
      });

      await prisma.distributorProfile.create({
        data: {
          distributorId: distributor.id,
          businessName: 'Test Distribution',
          distributorType: 'REGIONAL',
          addressLine1: 'Test',
          city: 'Test',
          state: 'Test',
          pincode: '123456',
          contactPersonName: 'Test',
          contactPhone: '+91-9876543210',
          coverageStates: ['Test'],
        },
      });

      const response = await request(app)
        .patch(`/api/v1/admin/distributors/${distributor.id}/verify`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          action: 'VERIFIED',
          reason: 'Verified',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.verificationStatus).toBe('VERIFIED');
    });
  });

  // =====================================
  // Retailer Management Tests
  // =====================================

  describe('GET /api/v1/admin/retailers', () => {
    it('should list all retailers', async () => {
      const admin = await createTestAdmin();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      await prisma.retailer.createMany({
        data: [
          {
            email: `retailer1.${Date.now()}@example.com`,
            passwordHash: 'hash',
            verificationStatus: 'VERIFIED',
          },
          {
            email: `retailer2.${Date.now()}@example.com`,
            passwordHash: 'hash',
            verificationStatus: 'PENDING',
          },
        ],
      });

      const response = await request(app)
        .get('/api/v1/admin/retailers')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });
  });

  // =====================================
  // Product Management Tests
  // =====================================

  describe('GET /api/v1/admin/products', () => {
    it('should list all products', async () => {
      const admin = await createTestAdmin();
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      await createTestProduct(manufacturer.id);
      await prisma.product.create({
        data: {
          uniqueProductId: 'TRK-2024-ADM2',
          traceId: generateProductTraceId(),
          manufacturerId: manufacturer.id,
          name: 'Product 2',
          category: 'Category',
          batchNumber: 'BATCH-002',
          unit: 'kg',
          manufacturingDate: new Date('2024-01-01'),
          expiryDate: new Date('2024-12-31'),
          status: 'ACTIVE',
        },
      });

      const response = await request(app)
        .get('/api/v1/admin/products')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it('should filter products by status', async () => {
      const admin = await createTestAdmin();
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      await prisma.product.createMany({
        data: [
          {
            uniqueProductId: 'TRK-2024-ADM3',
            traceId: generateProductTraceId(),
            manufacturerId: manufacturer.id,
            name: 'Active Product',
            category: 'Category',
            batchNumber: 'BATCH-003',
            unit: 'kg',
            manufacturingDate: new Date('2024-01-01'),
            expiryDate: new Date('2024-12-31'),
            status: 'ACTIVE',
          },
          {
            uniqueProductId: 'TRK-2024-ADM4',
            traceId: generateProductTraceId(),
            manufacturerId: manufacturer.id,
            name: 'Recalled Product',
            category: 'Category',
            batchNumber: 'BATCH-004',
            unit: 'kg',
            manufacturingDate: new Date('2024-01-01'),
            expiryDate: new Date('2024-12-31'),
            status: 'RECALLED',
          },
        ],
      });

      const response = await request(app)
        .get('/api/v1/admin/products?status=RECALLED')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.every((p: any) => p.status === 'RECALLED')).toBe(true);
    });
  });

  describe('PATCH /api/v1/admin/products/:id/recall', () => {
    it('should recall a product', async () => {
      const admin = await createTestAdmin();
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      const product = await createTestProduct(manufacturer.id);

      const response = await request(app)
        .patch(`/api/v1/admin/products/${product.id}/recall`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          reason: 'Quality issue detected',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('RECALLED');
    });
  });

  // =====================================
  // Logs & Events Tests
  // =====================================

  describe('GET /api/v1/admin/scanlogs', () => {
    it('should get scan logs', async () => {
      const admin = await createTestAdmin();
      const manufacturer = await createTestManufacturer();
      const product = await createTestProduct(manufacturer.id);
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      // Create scan logs
      await prisma.scanLog.createMany({
        data: [
          {
            productId: product.id,
            traceId: product.traceId,
            scannedAt: new Date(),
            ipAddress: 'Store A',
            scannerRole: 'RETAILER',
          },
          {
            productId: product.id,
            traceId: product.traceId,
            scannedAt: new Date(),
            ipAddress: 'Store B',
            scannerRole: 'RETAILER',
          },
        ],
      });

      const response = await request(app)
        .get('/api/v1/admin/scanlogs')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('GET /api/v1/admin/events', () => {
    it('should get batch events', async () => {
      const admin = await createTestAdmin();
      const manufacturer = await createTestManufacturer();
      const product = await createTestProduct(manufacturer.id);
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      // Create batch events
      await prisma.chainEvent.createMany({
        data: [
          {
            traceId: product.traceId,
            productionBatchId: null,
            actorType: 'MANUFACTURER',
            actorId: manufacturer.id,
            eventType: 'MANUFACTURER_PROCESSED',
            notes: 'Factory A',
          },
          {
            traceId: product.traceId,
            productionBatchId: null,
            actorType: 'MANUFACTURER',
            actorId: manufacturer.id,
            eventType: 'MANUFACTURER_DISPATCHED',
            notes: 'Factory A',
          },
        ],
      });

      const response = await request(app)
        .get('/api/v1/admin/events')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });
  });

  // =====================================
  // Dashboard Tests
  // =====================================

  describe('GET /api/v1/admin/dashboard', () => {
    it('should get admin dashboard statistics', async () => {
      const admin = await createTestAdmin();
      const manufacturer = await createTestManufacturer();
      await createTestProducer();
      const accessToken = generateTestAccessToken(admin.id, 'ADMIN');

      // Create some data
      await createTestProduct(manufacturer.id);

      const response = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.entities).toHaveProperty('producers');
      expect(response.body.data.entities).toHaveProperty('manufacturers');
      expect(response.body.data.products).toHaveProperty('total');
    });
  });
});

