import request from "supertest";
import app from "../../src/app";
import {
  prisma,
  cleanupDatabase,
  createTestManufacturer,
  generateTestAccessToken,
  mockManufacturerProfileData,
} from "../helpers/testHelpers";
import { generateProductTraceId } from "../../src/utils/traceId";

describe("Manufacturer Integration Tests", () => {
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
  // Account Management Tests
  // =====================================

  describe("GET /api/v1/manufacturers/me", () => {
    it("should get authenticated manufacturer account", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const response = await request(app)
        .get("/api/v1/manufacturers/me")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(manufacturer.id);
      expect(response.body.data.email).toBe(manufacturer.email);
    });

    it("should reject unauthenticated request", async () => {
      const response = await request(app)
        .get("/api/v1/manufacturers/me")
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  // =====================================
  // Profile Management Tests
  // =====================================

  describe("POST /api/v1/manufacturers/me/profile", () => {
    it("should create manufacturer profile with valid data", async () => {
      const manufacturer = await prisma.manufacturer.create({
        data: {
          email: `newmanufacturer.${Date.now()}@example.com`,
          passwordHash: "hash",
        },
      });
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );
      const profileData = mockManufacturerProfileData();

      const response = await request(app)
        .post("/api/v1/manufacturers/me/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(profileData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.businessName).toBe(
        profileData.businessName,
      );
      expect(response.body.data.manufacturerType).toBe(
        profileData.manufacturerType,
      );
    });

    it("should reject creating duplicate profile", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );
      const profileData = mockManufacturerProfileData();

      const response = await request(app)
        .post("/api/v1/manufacturers/me/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(profileData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/manufacturers/me/profile", () => {
    it("should get manufacturer profile", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const response = await request(app)
        .get("/api/v1/manufacturers/me/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty("businessName");
      expect(response.body.data).toHaveProperty("manufacturerType");
    });
  });

  describe("PATCH /api/v1/manufacturers/me/profile", () => {
    it("should update manufacturer profile", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const response = await request(app)
        .patch("/api/v1/manufacturers/me/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          businessName: "Updated Manufacturing Ltd",
          contactPhone: "+91-9999999999",
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.businessName).toBe(
        "Updated Manufacturing Ltd",
      );
    });
  });

  // =====================================
  // Product Creation & Management Tests
  // =====================================

  describe("POST /api/v1/manufacturers/me/products", () => {
    it("should create product with QR code for verified manufacturer", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const productData = {
        name: "Premium Flour",
        description: "High quality wheat flour",
        category: "Food Products",
        batchNumber: `BATCH-${Date.now()}`,
        unit: "kg",
        manufacturingDate: new Date("2024-01-15").toISOString(),
        expiryDate: new Date("2024-12-31").toISOString(),
        weight: 1000,
        packagingType: "Bag",
        
      };

      const response = await request(app)
        .post("/api/v1/manufacturers/me/products")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(productData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(productData.name);
      expect(response.body.data).toHaveProperty("uniqueProductId");
      expect(response.body.data).toHaveProperty("qrCodeUrl");
      expect(response.body.data.qrCodeUrl).toContain(
        "data:image/png;base64",
      );
    });

    it("should reject product creation for unverified manufacturer", async () => {
      const manufacturer = await prisma.manufacturer.create({
        data: {
          email: `unverified.${Date.now()}@example.com`,
          passwordHash: "hash",
          verificationStatus: "PENDING",
          isProfileComplete: true,
        },
      });

      await prisma.manufacturerProfile.create({
        data: {
          manufacturerId: manufacturer.id,
          businessName: "Test Manufacturing",
          manufacturerType: "FOOD_PROCESSING",
          addressLine1: "Test",
          city: "Test",
          state: "Test",
          pincode: "123456",
          contactPersonName: "Test",
          contactPhone: "+91-9876543210",
        },
      });

      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const response = await request(app)
        .post("/api/v1/manufacturers/me/products")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          name: "Test Product",
          category: "Test",
          batchNumber: "TEST-001",
        })
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should create product via API", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const productData = {
        name: "Salted Wheat Crackers",
        category: "Snacks",
        batchNumber: `BATCH-${Date.now()}`,
        unit: "kg",
        manufacturingDate: new Date("2024-01-15").toISOString(),
        expiryDate: new Date("2024-06-15").toISOString(),
      };

      const response = await request(app)
        .post("/api/v1/manufacturers/me/products")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(productData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(productData.name);
      expect(response.body.data.traceId).toBeDefined();
    });
  });

  describe("GET /api/v1/manufacturers/me/products", () => {
    it("should list all products for manufacturer", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      // Create products
      await prisma.product.createMany({
        data: [
          {
            uniqueProductId: "TRK-2024-MFG1",
            traceId: generateProductTraceId(),
            manufacturerId: manufacturer.id,
            name: "Product 1",
            category: "Category 1",
            batchNumber: "BATCH-001",
            unit: "kg",
            manufacturingDate: new Date("2024-01-01"),
            expiryDate: new Date("2024-12-31"),
            status: "ACTIVE",
          },
          {
            uniqueProductId: "TRK-2024-MFG2",
            traceId: generateProductTraceId(),
            manufacturerId: manufacturer.id,
            name: "Product 2",
            category: "Category 2",
            batchNumber: "BATCH-002",
            unit: "kg",
            manufacturingDate: new Date("2024-01-01"),
            expiryDate: new Date("2024-12-31"),
            status: "ACTIVE",
          },
        ],
      });

      const response = await request(app)
        .get("/api/v1/manufacturers/me/products")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data).toHaveLength(2);
    });
  });

  describe("GET /api/v1/manufacturers/me/products/:id", () => {
    it("should get specific product with details", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const product = await prisma.product.create({
        data: {
          uniqueProductId: "TRK-2024-TEST1",
          traceId: generateProductTraceId(),
          manufacturerId: manufacturer.id,
          name: "Test Product",
          category: "Test Category",
          batchNumber: "BATCH-001",
          unit: "kg",
          manufacturingDate: new Date("2024-01-01"),
          expiryDate: new Date("2024-12-31"),
          status: "ACTIVE",
        },
      });

      const response = await request(app)
        .get(`/api/v1/manufacturers/me/products/${product.id}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(product.id);
      expect(response.body.data.name).toBe("Test Product");
    });

    it("should reject getting another manufacturer's product", async () => {
      const manufacturer1 = await createTestManufacturer();
      const manufacturer2 = await prisma.manufacturer.create({
        data: {
          email: `manufacturer2.${Date.now()}@example.com`,
          passwordHash: "hash",
        },
      });

      const product = await prisma.product.create({
        data: {
          uniqueProductId: "TRK-2024-TEST2",
          traceId: generateProductTraceId(),
          manufacturerId: manufacturer2.id,
          name: "Other Product",
          category: "Category",
          batchNumber: "BATCH-002",
          unit: "kg",
          manufacturingDate: new Date("2024-01-01"),
          expiryDate: new Date("2024-12-31"),
          status: "ACTIVE",
        },
      });

      const accessToken = generateTestAccessToken(
        manufacturer1.id,
        "MANUFACTURER",
      );

      const response = await request(app)
        .get(`/api/v1/manufacturers/me/products/${product.id}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe("PATCH /api/v1/manufacturers/me/products/:id", () => {
    it("should update product details", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const product = await prisma.product.create({
        data: {
          uniqueProductId: "TRK-2024-TEST3",
          traceId: generateProductTraceId(),
          manufacturerId: manufacturer.id,
          name: "Original Name",
          category: "Category",
          batchNumber: "BATCH-003",
          unit: "kg",
          manufacturingDate: new Date("2024-01-01"),
          expiryDate: new Date("2024-12-31"),
          status: "ACTIVE",
        },
      });

      const response = await request(app)
        .patch(`/api/v1/manufacturers/me/products/${product.id}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          name: "Updated Name",
          description: "Updated description",
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe("Updated Name");
      expect(response.body.data.description).toBe(
        "Updated description",
      );
    });
  });

  describe("PATCH /api/v1/manufacturers/me/products/:id/status", () => {
    it("should update product status", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const product = await prisma.product.create({
        data: {
          uniqueProductId: "TRK-2024-TEST4",
          traceId: generateProductTraceId(),
          manufacturerId: manufacturer.id,
          name: "Test Product",
          category: "Category",
          batchNumber: "BATCH-004",
          unit: "kg",
          manufacturingDate: new Date("2024-01-01"),
          expiryDate: new Date("2024-12-31"),
          status: "ACTIVE",
        },
      });

      const response = await request(app)
        .patch(`/api/v1/manufacturers/me/products/${product.id}/status`)
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          status: "SOLD",
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe("SOLD");
    });
  });

  describe("DELETE /api/v1/manufacturers/me/products/:id", () => {
    it("should delete product", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const product = await prisma.product.create({
        data: {
          uniqueProductId: "TRK-2024-TEST5",
          traceId: generateProductTraceId(),
          manufacturerId: manufacturer.id,
          name: "Product to Delete",
          category: "Category",
          batchNumber: "BATCH-005",
          unit: "kg",
          manufacturingDate: new Date("2024-01-01"),
          expiryDate: new Date("2024-12-31"),
          status: "DRAFT",
        },
      });

      const response = await request(app)
        .delete(`/api/v1/manufacturers/me/products/${product.id}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify deletion
      const deletedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });
      expect(deletedProduct).toBeNull();
    });
  });

  describe("GET /api/v1/manufacturers/me/products/:id/qr", () => {
    it("should get product QR code", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const product = await prisma.product.create({
        data: {
          uniqueProductId: "TRK-2024-TEST6",
          traceId: generateProductTraceId(),
          manufacturerId: manufacturer.id,
          name: "QR Test Product",
          category: "Category",
          batchNumber: "BATCH-006",
          unit: "kg",
          manufacturingDate: new Date("2024-01-01"),
          expiryDate: new Date("2024-12-31"),
          status: "ACTIVE",
          qrCodeUrl: "data:image/png;base64,testqrcode",
        },
      });

      const response = await request(app)
        .get(`/api/v1/manufacturers/me/products/${product.id}/qr`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.qrCodeUrl).toContain("data:image/png;base64");
    });
  });

  describe("GET /api/v1/manufacturers/me/products/:id/timeline", () => {
    it("should get product timeline with batch events", async () => {
      const manufacturer = await createTestManufacturer();
      const accessToken = generateTestAccessToken(
        manufacturer.id,
        "MANUFACTURER",
      );

      const product = await prisma.product.create({
        data: {
          uniqueProductId: "TRK-2024-TEST7",
          traceId: generateProductTraceId(),
          manufacturerId: manufacturer.id,
          name: "Timeline Test Product",
          category: "Category",
          batchNumber: "BATCH-007",
          unit: "kg",
          manufacturingDate: new Date("2024-01-01"),
          expiryDate: new Date("2024-12-31"),
          status: "ACTIVE",
        },
      });

      // Create batch events
      await prisma.chainEvent.createMany({
        data: [
          {
            traceId: product.traceId,
            productionBatchId: null,
            actorType: "MANUFACTURER",
            actorId: manufacturer.id,
            eventType: "MANUFACTURER_PROCESSED",
            notes: "Factory A",
          },
          {
            traceId: product.traceId,
            productionBatchId: null,
            actorType: "MANUFACTURER",
            actorId: manufacturer.id,
            eventType: "QUALITY_CHECKED",
            notes: "Factory A",
          },
        ],
      });

      const response = await request(app)
        .get(`/api/v1/manufacturers/me/products/${product.id}/timeline`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data[0].eventType).toBeDefined();
    });
  });
});

