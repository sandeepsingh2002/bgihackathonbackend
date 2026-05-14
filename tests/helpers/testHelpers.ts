import { PrismaClient } from '@prisma/client';
import { signAccessToken, signRefreshToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/hash';
import { getRefreshTokenExpiry } from '../../src/utils/jwt';
import { generateProductTraceId } from '../../src/utils/traceId';

export const prisma = new PrismaClient();

// Clean up database after tests
export const cleanupDatabase = async () => {
  await prisma.scanLog.deleteMany();
  await prisma.storageCondition.deleteMany();
  await prisma.shipmentItem.deleteMany();
  await prisma.shipment.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.chainEvent.deleteMany();
  await prisma.productionBatchInput.deleteMany();
  await prisma.productionBatch.deleteMany();
  await prisma.rawMaterialLot.deleteMany();
  await prisma.product.deleteMany();
  await prisma.consumerProfile.deleteMany();
  await prisma.retailerProfile.deleteMany();
  await prisma.distributorProfile.deleteMany();
  await prisma.manufacturerProfile.deleteMany();
  await prisma.producerProfile.deleteMany();
  await prisma.retailStore.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.consumer.deleteMany();
  await prisma.retailer.deleteMany();
  await prisma.distributor.deleteMany();
  await prisma.manufacturer.deleteMany();
  await prisma.producer.deleteMany();
  await prisma.admin.deleteMany();
};

// Create test admin
export const createTestAdmin = async () => {
  const passwordHash = await hashPassword('TestAdmin123!');
  const suffix = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
  return prisma.admin.create({
    data: {
      email: `test.admin.${suffix}@example.com`,
      passwordHash,
      name: 'Test Admin',
      isSuperAdmin: true,
    },
  });
};

// Create test producer
export const createTestProducer = async () => {
  const passwordHash = await hashPassword('TestProducer123!');
  const suffix = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
  const producer = await prisma.producer.create({
    data: {
      email: `test.producer.${suffix}@example.com`,
      passwordHash,
      verificationStatus: 'VERIFIED',
      isProfileComplete: true,
    },
  });

  await prisma.producerProfile.create({
    data: {
      producerId: producer.id,
      businessName: 'Test Farm',
      producerType: 'FARM',
      addressLine1: 'Test Address',
      city: 'Test City',
      state: 'Test State',
      pincode: '123456',
      contactPersonName: 'Test Person',
      contactPhone: '+91-9876543210',
    },
  });

  return producer;
};

// Create test manufacturer
export const createTestManufacturer = async () => {
  const passwordHash = await hashPassword('TestManufacturer123!');
  const suffix = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
  const manufacturer = await prisma.manufacturer.create({
    data: {
      email: `test.manufacturer.${suffix}@example.com`,
      passwordHash,
      verificationStatus: 'VERIFIED',
      isProfileComplete: true,
    },
  });

  await prisma.manufacturerProfile.create({
    data: {
      manufacturerId: manufacturer.id,
      businessName: 'Test Manufacturing',
      manufacturerType: 'FOOD_PROCESSING',
      addressLine1: 'Test Address',
      city: 'Test City',
      state: 'Test State',
      pincode: '123456',
      contactPersonName: 'Test Person',
      contactPhone: '+91-9876543210',
    },
  });

  return manufacturer;
};

// Create test consumer
export const createTestConsumer = async () => {
  const passwordHash = await hashPassword('TestConsumer123!');
  const suffix = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
  return prisma.consumer.create({
    data: {
      email: `test.consumer.${suffix}@example.com`,
      passwordHash,
    },
  });
};

// Generate access token for testing
export const generateTestAccessToken = (entityId: string, entityType: string) => {
  return signAccessToken({
    sub: entityId,
    entityType: entityType as any,
  });
};

// Generate refresh token for testing
export const generateTestRefreshToken = async (entityId: string, entityType: string) => {
  const token = signRefreshToken({
    sub: entityId,
    entityType: entityType as any,
  });

  await prisma.refreshToken.create({
    data: {
      token,
      entityId,
      entityType,
      expiresAt: getRefreshTokenExpiry(),
    },
  });

  return token;
};

// Create test product
export const createTestProduct = async (manufacturerId: string) => {
  const traceId = generateProductTraceId();
  const suffix = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
  return prisma.product.create({
    data: {
      uniqueProductId: `TRK-2024-TEST-${suffix}`,
      traceId,
      manufacturerId,
      name: 'Test Product',
      category: 'Test Category',
      batchNumber: 'BATCH-TEST-001',
      unit: 'kg',
      manufacturingDate: new Date('2024-01-01'),
      expiryDate: new Date('2024-12-31'),
      status: 'ACTIVE',
      qrCodeUrl: 'data:image/png;base64,test',
    },
  });
};

// Mock data generators
export const mockProducerData = () => ({
  email: `producer.${Date.now()}@example.com`,
  password: 'SecurePass123!',
});

export const mockProducerProfileData = () => ({
  businessName: 'Test Farm',
  producerType: 'FARM',
  addressLine1: 'Survey No 123',
  city: 'Test City',
  state: 'Test State',
  pincode: '123456',
  contactPersonName: 'Test Farmer',
  contactPhone: '+91-9876543210',
  primaryCrops: ['Wheat', 'Rice'],
  certifications: ['Organic'],
});

export const mockManufacturerData = () => ({
  email: `manufacturer.${Date.now()}@example.com`,
  password: 'SecurePass123!',
});

export const mockManufacturerProfileData = () => ({
  businessName: 'Test Manufacturing Ltd',
  manufacturerType: 'FOOD_PROCESSING',
  addressLine1: 'Plot 45, Industrial Area',
  city: 'Test City',
  state: 'Test State',
  pincode: '123456',
  contactPersonName: 'Test Manager',
  contactPhone: '+91-9876543211',
  productCategories: ['Food Products'],
  certifications: ['ISO 22000'],
});

export const mockProductData = () => ({
  name: 'Test Product',
  description: 'Test product description',
  category: 'Test Category',
  batchNumber: `BATCH-${Date.now()}`,
  unit: 'kg',
  manufacturingDate: new Date('2024-01-01').toISOString(),
  expiryDate: new Date('2024-12-31').toISOString(),
  weight: 1000,
  packagingType: 'Box',
});
