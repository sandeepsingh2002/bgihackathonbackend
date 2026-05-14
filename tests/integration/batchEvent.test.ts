import request from 'supertest';
import app from '../../src/app';
import {
  prisma,
  cleanupDatabase,
  createTestManufacturer,
  createTestProduct,
  generateTestAccessToken,
} from '../helpers/testHelpers';

describe('Chain Event Integration Tests', () => {
  jest.setTimeout(30_000);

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

  describe('POST /api/v1/events', () => {
    it('should create chain event for verified manufacturer on product trace', async () => {
      const manufacturer = await createTestManufacturer();
      const product = await createTestProduct(manufacturer.id);
      const accessToken = generateTestAccessToken(manufacturer.id, 'MANUFACTURER');

      const response = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          traceId: product.traceId,
          eventType: 'MANUFACTURER_PROCESSED',
          notes: 'Additional processing note',
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.event.eventType).toBe('MANUFACTURER_PROCESSED');
    });

    it('should reject event creation without authentication', async () => {
      const manufacturer = await createTestManufacturer();
      const product = await createTestProduct(manufacturer.id);

      const response = await request(app)
        .post('/api/v1/events')
        .send({
          traceId: product.traceId,
          eventType: 'MANUFACTURER_PROCESSED',
        })
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/events/trace/:traceId', () => {
    it('should return timeline for product trace', async () => {
      const manufacturer = await createTestManufacturer();
      const product = await createTestProduct(manufacturer.id);
      const accessToken = generateTestAccessToken(manufacturer.id, 'MANUFACTURER');

      const response = await request(app)
        .get(`/api/v1/events/trace/${encodeURIComponent(product.traceId)}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data.events)).toBe(true);
    });
  });
});
