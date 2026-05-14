import request from "supertest";
import app from "../../src/app";
import {
  prisma,
  cleanupDatabase,
  createTestProducer,
  generateTestAccessToken,
  mockProducerProfileData,
} from "../helpers/testHelpers";
import { generateProductTraceId } from "../../src/utils/traceId";

describe("Producer Integration Tests", () => {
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

  describe("GET /api/v1/producers/me", () => {
    it("should get authenticated producer account", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const response = await request(app)
        .get("/api/v1/producers/me")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(producer.id);
      expect(response.body.data.email).toBe(producer.email);
    });

    it("should reject unauthenticated request", async () => {
      const response = await request(app)
        .get("/api/v1/producers/me")
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  // =====================================
  // Profile Management Tests
  // =====================================

  describe("POST /api/v1/producers/me/profile", () => {
    it("should create producer profile with valid data", async () => {
      const producer = await prisma.producer.create({
        data: {
          email: `newproducer.${Date.now()}@example.com`,
          passwordHash: "hash",
        },
      });
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");
      const profileData = mockProducerProfileData();

      const response = await request(app)
        .post("/api/v1/producers/me/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(profileData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.businessName).toBe(
        profileData.businessName,
      );
      expect(response.body.data.producerType).toBe(
        profileData.producerType,
      );
    });

    it("should reject creating duplicate profile", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");
      const profileData = mockProducerProfileData();

      const response = await request(app)
        .post("/api/v1/producers/me/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(profileData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/producers/me/profile", () => {
    it("should get producer profile", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const response = await request(app)
        .get("/api/v1/producers/me/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty("businessName");
      expect(response.body.data).toHaveProperty("producerType");
    });
  });

  describe("PATCH /api/v1/producers/me/profile", () => {
    it("should update producer profile", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const response = await request(app)
        .patch("/api/v1/producers/me/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          businessName: "Updated Farm Name",
          contactPhone: "+91-9999999999",
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.businessName).toBe("Updated Farm Name");
    });
  });

  // =====================================
  // Raw Materials Management Tests
  // =====================================

  describe("POST /api/v1/producers/me/raw-material-lots", () => {
    it("should add raw material lot for verified producer", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const rawMaterialData = {
        materialName: "Organic Wheat",
        materialCategory: "GRAIN",
        harvestDate: new Date("2024-01-15").toISOString(),
        quantity: 1000,
        unit: "kg",
      };

      const response = await request(app)
        .post("/api/v1/producers/me/raw-material-lots")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(rawMaterialData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.materialName).toBe(rawMaterialData.materialName);
      expect(response.body.data.traceId).toBeDefined();
    });

    it("should reject raw material lot creation for unverified producer", async () => {
      const producer = await prisma.producer.create({
        data: {
          email: `unverified.${Date.now()}@example.com`,
          passwordHash: "hash",
          verificationStatus: "PENDING",
          isProfileComplete: true,
        },
      });

      await prisma.producerProfile.create({
        data: {
          producerId: producer.id,
          businessName: "Test Farm",
          producerType: "FARM",
          addressLine1: "Test",
          city: "Test",
          state: "Test",
          pincode: "123456",
          contactPersonName: "Test",
          contactPhone: "+91-9876543210",
        },
      });

      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const response = await request(app)
        .post("/api/v1/producers/me/raw-material-lots")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          materialName: "Test Material",
          materialCategory: "OTHER",
          harvestDate: new Date().toISOString(),
          quantity: 100,
          unit: "kg",
        })
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/producers/me/raw-material-lots", () => {
    it("should list all raw material lots for producer", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      await prisma.rawMaterialLot.createMany({
        data: [
          {
            producerId: producer.id,
            traceId: `TRACE-RML-T-${Date.now()}-A`,
            materialName: "Wheat",
            materialCategory: "GRAIN",
            harvestDate: new Date("2024-01-01"),
            quantity: 1000,
            unit: "kg",
            lotNumber: `LOT-${Date.now()}-a`,
            currentOwnerType: "PRODUCER",
            currentOwnerId: producer.id,
            status: "AVAILABLE",
          },
          {
            producerId: producer.id,
            traceId: `TRACE-RML-T-${Date.now()}-B`,
            materialName: "Rice",
            materialCategory: "GRAIN",
            harvestDate: new Date("2024-02-01"),
            quantity: 500,
            unit: "kg",
            lotNumber: `LOT-${Date.now()}-b`,
            currentOwnerType: "PRODUCER",
            currentOwnerId: producer.id,
            status: "AVAILABLE",
          },
        ],
      });

      const response = await request(app)
        .get("/api/v1/producers/me/raw-material-lots")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
    });
  });

  describe("GET /api/v1/producers/me/raw-material-lots/:id", () => {
    it("should get specific raw material lot", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const rawMaterial = await prisma.rawMaterialLot.create({
        data: {
          producerId: producer.id,
          traceId: `TRACE-RML-T-${Date.now()}-C`,
          materialName: "Wheat",
          materialCategory: "GRAIN",
          harvestDate: new Date("2024-01-01"),
          quantity: 1000,
          unit: "kg",
          lotNumber: `LOT-${Date.now()}-c`,
          currentOwnerType: "PRODUCER",
          currentOwnerId: producer.id,
          status: "AVAILABLE",
        },
      });

      const response = await request(app)
        .get(`/api/v1/producers/me/raw-material-lots/${rawMaterial.id}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(rawMaterial.id);
      expect(response.body.data.materialName).toBe("Wheat");
    });

    it("should reject getting another producer's raw material lot", async () => {
      const producer1 = await createTestProducer();
      const producer2 = await prisma.producer.create({
        data: {
          email: `producer2.${Date.now()}@example.com`,
          passwordHash: "hash",
        },
      });

      const rawMaterial = await prisma.rawMaterialLot.create({
        data: {
          producerId: producer2.id,
          traceId: `TRACE-RML-T-${Date.now()}-D`,
          materialName: "Wheat",
          materialCategory: "GRAIN",
          harvestDate: new Date("2024-01-01"),
          quantity: 1000,
          unit: "kg",
          lotNumber: `LOT-${Date.now()}-d`,
          currentOwnerType: "PRODUCER",
          currentOwnerId: producer2.id,
          status: "AVAILABLE",
        },
      });

      const accessToken = generateTestAccessToken(producer1.id, "PRODUCER");

      const response = await request(app)
        .get(`/api/v1/producers/me/raw-material-lots/${rawMaterial.id}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe("PATCH /api/v1/producers/me/raw-material-lots/:id", () => {
    it("should update raw material lot", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const rawMaterial = await prisma.rawMaterialLot.create({
        data: {
          producerId: producer.id,
          traceId: `TRACE-RML-T-${Date.now()}-E`,
          materialName: "Wheat",
          materialCategory: "GRAIN",
          harvestDate: new Date("2024-01-01"),
          quantity: 1000,
          unit: "kg",
          lotNumber: `LOT-${Date.now()}-e`,
          currentOwnerType: "PRODUCER",
          currentOwnerId: producer.id,
          status: "AVAILABLE",
        },
      });

      const response = await request(app)
        .patch(`/api/v1/producers/me/raw-material-lots/${rawMaterial.id}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          quantity: 1500,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.quantity).toBe(1500);
    });
  });

  describe("DELETE /api/v1/producers/me/raw-material-lots/:id", () => {
    it("should reject delete for trace integrity", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const rawMaterial = await prisma.rawMaterialLot.create({
        data: {
          producerId: producer.id,
          traceId: `TRACE-RML-T-${Date.now()}-F`,
          materialName: "Wheat",
          materialCategory: "GRAIN",
          harvestDate: new Date("2024-01-01"),
          quantity: 1000,
          unit: "kg",
          lotNumber: `LOT-${Date.now()}-f`,
          currentOwnerType: "PRODUCER",
          currentOwnerId: producer.id,
          status: "AVAILABLE",
        },
      });

      const response = await request(app)
        .delete(`/api/v1/producers/me/raw-material-lots/${rawMaterial.id}`)
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  // =====================================
  // Product Management Tests
  // =====================================

  describe("POST /api/v1/producers/me/products", () => {
    it("should create product for verified producer", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const productData = {
        name: "Organic Wheat Flour",
        description: "Stone-ground organic wheat flour",
        category: "Grain Products",
        batchNumber: `BATCH-${Date.now()}`,
        unit: "kg",
        manufacturingDate: new Date("2024-01-15").toISOString(),
        expiryDate: new Date("2024-12-31").toISOString(),
        weight: 500,

      };

      const response = await request(app)
        .post("/api/v1/producers/me/products")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(productData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(productData.name);
      expect(response.body.data).toHaveProperty("uniqueProductId");
    });

    it("should reject product creation for unverified producer", async () => {
      const producer = await prisma.producer.create({
        data: {
          email: `unverified.${Date.now()}@example.com`,
          passwordHash: "hash",
          verificationStatus: "PENDING",
          isProfileComplete: true,
        },
      });

      await prisma.producerProfile.create({
        data: {
          producerId: producer.id,
          businessName: "Test Farm",
          producerType: "FARM",
          addressLine1: "Test",
          city: "Test",
          state: "Test",
          pincode: "123456",
          contactPersonName: "Test",
          contactPhone: "+91-9876543210",
        },
      });

      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const response = await request(app)
        .post("/api/v1/producers/me/products")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          name: "Test Product",
          category: "Test",
          batchNumber: "TEST-001",
        })
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/producers/me/products", () => {
    it("should list all products for producer", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      // Create products
      const t1 = generateProductTraceId();
      const t2 = generateProductTraceId();
      await prisma.product.createMany({
        data: [
          {
            uniqueProductId: "TRK-2024-PROD1",
            traceId: t1,
            producerId: producer.id,
            name: "Product 1",
            category: "Category 1",
            batchNumber: "BATCH-001",
            unit: "kg",
            manufacturingDate: new Date("2024-01-01"),
            expiryDate: new Date("2024-12-31"),
            status: "ACTIVE",
          },
          {
            uniqueProductId: "TRK-2024-PROD2",
            traceId: t2,
            producerId: producer.id,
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
        .get("/api/v1/producers/me/products")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
    });

    it("should filter products by status", async () => {
      const producer = await createTestProducer();
      const accessToken = generateTestAccessToken(producer.id, "PRODUCER");

      const t1 = generateProductTraceId();
      const t2 = generateProductTraceId();
      await prisma.product.createMany({
        data: [
          {
            uniqueProductId: "TRK-2024-PROD1",
            traceId: t1,
            producerId: producer.id,
            name: "Active Product",
            category: "Category",
            batchNumber: "BATCH-001",
            unit: "kg",
            manufacturingDate: new Date("2024-01-01"),
            expiryDate: new Date("2024-12-31"),
            status: "ACTIVE",
          },
          {
            uniqueProductId: "TRK-2024-PROD2",
            traceId: t2,
            producerId: producer.id,
            name: "Recalled Product",
            category: "Category",
            batchNumber: "BATCH-002",
            unit: "kg",
            manufacturingDate: new Date("2024-01-01"),
            expiryDate: new Date("2024-12-31"),
            status: "RECALLED",
          },
        ],
      });

      const response = await request(app)
        .get("/api/v1/producers/me/products?status=ACTIVE")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });
  });
});

