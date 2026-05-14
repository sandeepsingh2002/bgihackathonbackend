import request from 'supertest';
import app from '../../src/app';
import {
  prisma,
  cleanupDatabase,
  createTestManufacturer,
  createTestProduct,
} from '../helpers/testHelpers';

describe('Scan Integration Tests', () => {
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

  describe('GET /api/v1/scan/:uniqueProductId', () => {
    it('should scan product without authentication', async () => {
      const manufacturer = await createTestManufacturer();
      const product = await createTestProduct(manufacturer.id);

      const response = await request(app)
        .get(`/api/v1/scan/${product.uniqueProductId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product).toHaveProperty('uniqueProductId');
      expect(response.body.data.product.uniqueProductId).toBe(product.uniqueProductId);
      expect(response.body.data.product).toHaveProperty('traceId');
    });

    it('should scan by trace id', async () => {
      const manufacturer = await createTestManufacturer();
      const product = await createTestProduct(manufacturer.id);

      const response = await request(app)
        .get(`/api/v1/scan/${encodeURIComponent(product.traceId)}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product.traceId).toBe(product.traceId);
    });

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .get('/api/v1/scan/NON-EXISTENT-ID')
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/scan/:uniqueProductId/log', () => {
    it('should log scan without authentication', async () => {
      const manufacturer = await createTestManufacturer();
      const product = await createTestProduct(manufacturer.id);

      const response = await request(app)
        .post(`/api/v1/scan/${product.uniqueProductId}/log`)
        .send({})
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.traceId || response.body.data.productId).toBeTruthy();
    });
  });
});
