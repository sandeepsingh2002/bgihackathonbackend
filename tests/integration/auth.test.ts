import request from 'supertest';
import app from '../../src/app';
import {
  prisma,
  cleanupDatabase,
  createTestProducer,
  createTestManufacturer,
  createTestAdmin,
  createTestConsumer,
  generateTestAccessToken,
  generateTestRefreshToken,
  mockProducerData,
  mockManufacturerData,
} from '../helpers/testHelpers';

describe('Authentication Integration Tests', () => {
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
  // Producer Authentication Tests
  // =====================================

  describe('POST /api/v1/producers/register', () => {
    it('should register a new producer with valid data', async () => {
      const producerData = mockProducerData();

      const response = await request(app)
        .post('/api/v1/producers/register')
        .send(producerData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.email).toBe(producerData.email);
    });

    it('should reject registration with duplicate email', async () => {
      const producerData = mockProducerData();

      await request(app)
        .post('/api/v1/producers/register')
        .send(producerData)
        .expect(201);

      const response = await request(app)
        .post('/api/v1/producers/register')
        .send(producerData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('already exists');
    });

    it('should reject registration with weak password', async () => {
      const response = await request(app)
        .post('/api/v1/producers/register')
        .send({
          email: 'producer@test.com',
          password: 'weak',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/producers/login', () => {
    it('should login existing producer with correct credentials', async () => {
      const producer = await createTestProducer();

      const response = await request(app)
        .post('/api/v1/producers/login')
        .send({
          email: producer.email,
          password: 'TestProducer123!',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('accessToken');
      expect(response.body.data).toHaveProperty('refreshToken');
    });

    it('should reject login with incorrect password', async () => {
      const producer = await createTestProducer();

      const response = await request(app)
        .post('/api/v1/producers/login')
        .send({
          email: producer.email,
          password: 'WrongPassword123!',
        })
        .expect(401);

      expect(response.body.success).toBe(false);
    });

    it('should reject login with non-existent email', async () => {
      const response = await request(app)
        .post('/api/v1/producers/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'SomePassword123!',
        })
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/producers/refresh', () => {
    it('should refresh access token with valid refresh token', async () => {
      const producer = await createTestProducer();
      const refreshToken = await generateTestRefreshToken(producer.id, 'PRODUCER');

      const response = await request(app)
        .post('/api/v1/producers/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('accessToken');
    });

    it('should reject invalid refresh token', async () => {
      const response = await request(app)
        .post('/api/v1/producers/refresh')
        .send({ refreshToken: 'invalid-token' })
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/producers/logout', () => {
    it('should logout authenticated producer', async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, 'PRODUCER');
      const refreshToken = await generateTestRefreshToken(producer.id, 'PRODUCER');

      const response = await request(app)
        .post('/api/v1/producers/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ refreshToken })
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify refresh token is deleted
      const tokenExists = await prisma.refreshToken.findUnique({
        where: { token: refreshToken },
      });
      expect(tokenExists).toBeNull();
    });
  });

  // =====================================
  // Manufacturer Authentication Tests
  // =====================================

  describe('POST /api/v1/manufacturers/register', () => {
    it('should register a new manufacturer with valid data', async () => {
      const manufacturerData = mockManufacturerData();

      const response = await request(app)
        .post('/api/v1/manufacturers/register')
        .send(manufacturerData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.manufacturer.email).toBe(manufacturerData.email);
    });

    it('should reject duplicate manufacturer email', async () => {
      const manufacturerData = mockManufacturerData();

      await request(app)
        .post('/api/v1/manufacturers/register')
        .send(manufacturerData)
        .expect(201);

      const response = await request(app)
        .post('/api/v1/manufacturers/register')
        .send(manufacturerData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/manufacturers/login', () => {
    it('should login existing manufacturer', async () => {
      const manufacturer = await createTestManufacturer();

      const response = await request(app)
        .post('/api/v1/manufacturers/login')
        .send({
          email: manufacturer.email,
          password: 'TestManufacturer123!',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('accessToken');
    });
  });

  // =====================================
  // Distributor Authentication Tests
  // =====================================

  describe('POST /api/v1/distributors/register', () => {
    it('should register a new distributor', async () => {
      const response = await request(app)
        .post('/api/v1/distributors/register')
        .send({
          email: `distributor.${Date.now()}@example.com`,
          password: 'TestDistributor123!',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('email');
    });
  });

  describe('POST /api/v1/distributors/login', () => {
    it('should login existing distributor', async () => {
      const email = `distributor.${Date.now()}@example.com`;
      const password = 'TestDistributor123!';

      await request(app)
        .post('/api/v1/distributors/register')
        .send({ email, password });

      const response = await request(app)
        .post('/api/v1/distributors/login')
        .send({ email, password })
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  // =====================================
  // Retailer Authentication Tests
  // =====================================

  describe('POST /api/v1/retailers/register', () => {
    it('should register a new retailer', async () => {
      const response = await request(app)
        .post('/api/v1/retailers/register')
        .send({
          email: `retailer.${Date.now()}@example.com`,
          password: 'TestRetailer123!',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('email');
    });
  });

  describe('POST /api/v1/retailers/login', () => {
    it('should login existing retailer', async () => {
      const email = `retailer.${Date.now()}@example.com`;
      const password = 'TestRetailer123!';

      await request(app)
        .post('/api/v1/retailers/register')
        .send({ email, password });

      const response = await request(app)
        .post('/api/v1/retailers/login')
        .send({ email, password })
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  // =====================================
  // Consumer Authentication Tests
  // =====================================

  describe('POST /api/v1/consumers/register', () => {
    it('should register a new consumer', async () => {
      const response = await request(app)
        .post('/api/v1/consumers/register')
        .send({
          email: `consumer.${Date.now()}@example.com`,
          password: 'TestConsumer123!',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('consumer');
      expect(response.body.data).toHaveProperty('accessToken');
    });
  });

  describe('POST /api/v1/consumers/login', () => {
    it('should login existing consumer', async () => {
      const consumer = await createTestConsumer();

      const response = await request(app)
        .post('/api/v1/consumers/login')
        .send({
          email: consumer.email,
          password: 'TestConsumer123!',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('accessToken');
    });
  });

  // =====================================
  // Admin Authentication Tests
  // =====================================

  describe('POST /api/v1/admin/login', () => {
    it('should login existing admin', async () => {
      const admin = await createTestAdmin();

      const response = await request(app)
        .post('/api/v1/admin/login')
        .send({
          email: admin.email,
          password: 'TestAdmin123!',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('accessToken');
      expect(response.body.data.admin).toHaveProperty('isSuperAdmin');
    });

    it('should reject admin login with wrong credentials', async () => {
      const admin = await createTestAdmin();

      const response = await request(app)
        .post('/api/v1/admin/login')
        .send({
          email: admin.email,
          password: 'WrongPassword123!',
        })
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  // =====================================
  // Password Change Tests
  // =====================================

  describe('PATCH /api/v1/producers/me/password', () => {
    it('should change password for authenticated producer', async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, 'PRODUCER');

      const response = await request(app)
        .patch('/api/v1/producers/me/password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: 'TestProducer123!',
          newPassword: 'NewPassword123!',
        })
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify can login with new password
      const loginResponse = await request(app)
        .post('/api/v1/producers/login')
        .send({
          email: producer.email,
          password: 'NewPassword123!',
        })
        .expect(200);

      expect(loginResponse.body.success).toBe(true);
    });

    it('should reject password change with incorrect current password', async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, 'PRODUCER');

      const response = await request(app)
        .patch('/api/v1/producers/me/password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: 'WrongPassword123!',
          newPassword: 'NewPassword123!',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
