import prisma from "../../config/db";
import { hashPassword, comparePassword } from "../../utils/hash";
import {
  signAccessToken,
  signRefreshToken,
  getRefreshTokenExpiry,
} from "../../utils/jwt";
import { ProducerType, ProductStatus } from "@prisma/client";
import { generateQRCode } from "../../utils/qr";
import { signQrPayload } from "../../utils/traceQr";
import {
  generateLotNumber,
  generateProductTraceId,
  generateRawLotTraceId,
} from "../../utils/traceId";

// Register Producer
export const registerProducer = async (email: string, password: string) => {
  const existingProducer = await prisma.producer.findUnique({
    where: { email },
  });

  if (existingProducer) {
    throw new Error("Producer with this email already exists");
  }

  const passwordHash = await hashPassword(password);

  const producer = await prisma.producer.create({
    data: {
      email,
      passwordHash,
    },
    select: {
      id: true,
      email: true,
      createdAt: true,
      isProfileComplete: true,
      verificationStatus: true,
    },
  });

  return producer;
};

// Login Producer
export const loginProducer = async (email: string, password: string) => {
  const producer = await prisma.producer.findUnique({
    where: { email },
  });

  if (!producer) {
    throw new Error("Invalid credentials");
  }

  const isPasswordValid = await comparePassword(
    password,
    producer.passwordHash,
  );

  if (!isPasswordValid) {
    throw new Error("Invalid credentials");
  }

  const accessToken = signAccessToken({
    sub: producer.id,
    entityType: "PRODUCER",
  });

  const refreshToken = signRefreshToken({
    sub: producer.id,
    entityType: "PRODUCER",
  });

  // Store refresh token
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      entityId: producer.id,
      entityType: "PRODUCER",
      expiresAt: getRefreshTokenExpiry(),
    },
  });

  return {
    producer: {
      id: producer.id,
      email: producer.email,
      isProfileComplete: producer.isProfileComplete,
      verificationStatus: producer.verificationStatus,
    },
    accessToken,
    refreshToken,
  };
};

// Refresh Token
export const refreshProducerToken = async (refreshToken: string) => {
  const tokenRecord = await prisma.refreshToken.findFirst({
    where: {
      token: refreshToken,
      entityType: "PRODUCER",
      expiresAt: { gt: new Date() },
      revoked: false,
    },
  });

  if (!tokenRecord) {
    throw new Error("Invalid or expired refresh token");
  }

  const producer = await prisma.producer.findUnique({
    where: { id: tokenRecord.entityId },
  });

  if (!producer) {
    throw new Error("Producer not found");
  }

  const accessToken = signAccessToken({
    sub: producer.id,
    entityType: "PRODUCER",
  });

  const newRefreshToken = signRefreshToken({
    sub: producer.id,
    entityType: "PRODUCER",
  });

  // Delete old refresh token and create new one
  await prisma.refreshToken.delete({
    where: { id: tokenRecord.id },
  });

  await prisma.refreshToken.create({
    data: {
      token: newRefreshToken,
      entityId: producer.id,
      entityType: "PRODUCER",
      expiresAt: getRefreshTokenExpiry(),
    },
  });

  return {
    accessToken,
    refreshToken: newRefreshToken,
  };
};

// Logout Producer
export const logoutProducer = async (
  producerId: string,
  refreshToken?: string,
) => {
  if (refreshToken) {
    await prisma.refreshToken.deleteMany({
      where: {
        token: refreshToken,
        entityId: producerId,
        entityType: "PRODUCER",
      },
    });
  } else {
    // Delete all refresh tokens for this producer
    await prisma.refreshToken.deleteMany({
      where: {
        entityId: producerId,
        entityType: "PRODUCER",
      },
    });
  }
};

// Get Producer Account
export const getProducerAccount = async (producerId: string) => {
  const producer = await prisma.producer.findUnique({
    where: { id: producerId },
    select: {
      id: true,
      email: true,
      createdAt: true,
      updatedAt: true,
      isProfileComplete: true,
      verificationStatus: true,
      verifiedAt: true,
    },
  });

  if (!producer) {
    throw new Error("Producer not found");
  }

  return producer;
};

// Change Password
export const changeProducerPassword = async (
  producerId: string,
  currentPassword: string,
  newPassword: string,
) => {
  const producer = await prisma.producer.findUnique({
    where: { id: producerId },
  });

  if (!producer) {
    throw new Error("Producer not found");
  }

  const isPasswordValid = await comparePassword(
    currentPassword,
    producer.passwordHash,
  );

  if (!isPasswordValid) {
    throw new Error("Current password is incorrect");
  }

  const newPasswordHash = await hashPassword(newPassword);

  await prisma.producer.update({
    where: { id: producerId },
    data: { passwordHash: newPasswordHash },
  });

  // Delete all refresh tokens to force re-login
  await prisma.refreshToken.deleteMany({
    where: {
      entityId: producerId,
      entityType: "PRODUCER",
    },
  });
};

// Create Producer Profile
export const createProducerProfile = async (
  producerId: string,
  data: {
    businessName: string;
    producerType: ProducerType;
    registrationNo?: string;
    gstNumber?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
    geoLat?: number;
    geoLng?: number;
    contactPersonName: string;
    contactPhone: string;
    website?: string;
    businessLicenseUrl?: string;
    certificationUrls?: string[];
    farmPhotosUrls?: string[];
    totalAcres?: number;
    primaryCrops?: string[];
    certifications?: string[];
  },
) => {
  const existingProfile = await prisma.producerProfile.findUnique({
    where: { producerId },
  });

  if (existingProfile) {
    throw new Error("Profile already exists");
  }

  const profile = await prisma.producerProfile.create({
    data: {
      producerId,
      businessName: data.businessName,
      producerType: data.producerType,
      registrationNo: data.registrationNo,
      gstNumber: data.gstNumber,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      country: data.country || "India",
      geoLat: data.geoLat,
      geoLng: data.geoLng,
      contactPersonName: data.contactPersonName,
      contactPhone: data.contactPhone,
      website: data.website,
      businessLicenseUrl: data.businessLicenseUrl,
      certificationUrls: data.certificationUrls || [],
      farmPhotosUrls: data.farmPhotosUrls || [],
      totalAcres: data.totalAcres,
      primaryCrops: data.primaryCrops || [],
      certifications: data.certifications || [],
    },
  });

  // Update producer to mark profile as complete
  await prisma.producer.update({
    where: { id: producerId },
    data: { isProfileComplete: true },
  });

  return profile;
};

// Get Producer Profile
export const getProducerProfile = async (producerId: string) => {
  const profile = await prisma.producerProfile.findUnique({
    where: { producerId },
  });

  if (!profile) {
    throw new Error("Profile not found");
  }

  return profile;
};

// Update Producer Profile
export const updateProducerProfile = async (
  producerId: string,
  data: {
    businessName?: string;
    producerType?: ProducerType;
    registrationNo?: string;
    gstNumber?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
    geoLat?: number;
    geoLng?: number;
    contactPersonName?: string;
    contactPhone?: string;
    website?: string;
    businessLicenseUrl?: string;
    certificationUrls?: string[];
    farmPhotosUrls?: string[];
    totalAcres?: number;
    primaryCrops?: string[];
    certifications?: string[];
  },
) => {
  const existingProfile = await prisma.producerProfile.findUnique({
    where: { producerId },
  });

  if (!existingProfile) {
    throw new Error("Profile not found");
  }

  const profile = await prisma.producerProfile.update({
    where: { producerId },
    data,
  });

  return profile;
};

// Create Raw Material Lot (traceable)
export const createRawMaterialLot = async (
  producerId: string,
  data: {
    materialName: string;
    materialCategory: string;
    quantity: number;
    unit: string;
    harvestDate?: Date;
    expiryDate?: Date;
  },
) => {
  const traceId = generateRawLotTraceId();
  const lotNumber = generateLotNumber("LOT");
  const qrPayload = {
    traceId,
    productId: null as string | null,
    batchNumber: lotNumber,
    version: 1,
  };
  const qrSignature = signQrPayload(qrPayload as Record<string, unknown>);
  const qrString = JSON.stringify({ ...qrPayload, signature: qrSignature });
  const qrCodeUrl = await generateQRCode(qrString);

  return prisma.$transaction(async (tx) => {
    const lot = await tx.rawMaterialLot.create({
      data: {
        traceId,
        producerId,
        materialName: data.materialName,
        materialCategory: data.materialCategory,
        quantity: data.quantity,
        unit: data.unit,
        harvestDate: data.harvestDate,
        expiryDate: data.expiryDate,
        lotNumber,
        qrCodeUrl,
        currentOwnerType: "PRODUCER",
        currentOwnerId: producerId,
        status: "AVAILABLE",
      },
    });

    await tx.inventoryItem.create({
      data: {
        ownerType: "PRODUCER",
        ownerId: producerId,
        traceId: lot.traceId,
        itemType: "RAW_MATERIAL_LOT",
        quantity: data.quantity,
        availableQuantity: data.quantity,
      },
    });

    await tx.chainEvent.create({
      data: {
        traceId: lot.traceId,
        productionBatchId: null,
        actorType: "PRODUCER",
        actorId: producerId,
        eventType: "PRODUCER_CREATED",
        notes: `Raw material lot ${lotNumber} created`,
        metadata: { lotId: lot.id },
      },
    });

    return lot;
  });
};

export const listRawMaterialLots = async (producerId: string) => {
  return prisma.rawMaterialLot.findMany({
    where: { producerId },
    orderBy: { createdAt: "desc" },
  });
};

export const getRawMaterialLot = async (producerId: string, lotId: string) => {
  const lot = await prisma.rawMaterialLot.findFirst({
    where: { id: lotId, producerId },
  });
  if (!lot) throw new Error("Raw material lot not found");
  return lot;
};

export const updateRawMaterialLot = async (
  producerId: string,
  lotId: string,
  data: {
    materialName?: string;
    materialCategory?: string;
    quantity?: number;
    unit?: string;
    harvestDate?: Date;
    expiryDate?: Date;
    status?: string;
  },
) => {
  const existing = await prisma.rawMaterialLot.findFirst({
    where: { id: lotId, producerId },
  });
  if (!existing) throw new Error("Raw material lot not found");
  if (existing.currentOwnerType !== "PRODUCER" || existing.currentOwnerId !== producerId) {
    throw new Error("Cannot edit a lot that has left producer custody");
  }

  return prisma.rawMaterialLot.update({
    where: { id: lotId },
    data,
  });
};

export const deleteRawMaterialLot = async (_producerId: string, _lotId: string) => {
  throw new Error("Raw material lot deletion is disabled to preserve immutable trace history");
};

// Create Product
export const createProducerProduct = async (
  producerId: string,
  data: {
    name: string;
    description?: string;
    category: string;
    subCategory?: string;
    brand?: string;
    skuCode?: string;
    batchNumber: string;
    unit: string;
    manufacturingDate: Date;
    expiryDate: Date;
    bestBeforeDate?: Date;
    weight?: number;
    dimensions?: string;
    packagingType?: string;
    fssaiApprovalNo?: string;
    countryOfOrigin?: string;
    hsnCode?: string;
    status?: ProductStatus;
  },
) => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  const uniqueProductId = `PRD-${timestamp}-${random}`.toUpperCase();
  const traceId = generateProductTraceId();

  const product = await prisma.product.create({
    data: {
      uniqueProductId,
      traceId,
      producerId,
      name: data.name,
      description: data.description,
      category: data.category,
      subCategory: data.subCategory,
      brand: data.brand,
      skuCode: data.skuCode,
      batchNumber: data.batchNumber,
      unit: data.unit,
      manufacturingDate: data.manufacturingDate,
      expiryDate: data.expiryDate,
      bestBeforeDate: data.bestBeforeDate,
      weight: data.weight,
      dimensions: data.dimensions,
      packagingType: data.packagingType,
      fssaiApprovalNo: data.fssaiApprovalNo,
      countryOfOrigin: data.countryOfOrigin || "India",
      hsnCode: data.hsnCode,
      status: data.status || "DRAFT",
    },
  });

  const qrPayload = {
    traceId,
    productId: product.id,
    batchNumber: product.batchNumber,
    version: 1,
  };
  const qrSignature = signQrPayload(qrPayload as Record<string, unknown>);
  const qrString = JSON.stringify({ ...qrPayload, signature: qrSignature });
  const qrCodeUrl = await generateQRCode(qrString);

  await prisma.$transaction([
    prisma.product.update({
      where: { id: product.id },
      data: {
        qrPayload: qrPayload as object,
        qrSignature,
        qrCodeUrl,
      },
    }),
    prisma.chainEvent.create({
      data: {
        traceId,
        productionBatchId: null,
        actorType: "PRODUCER",
        actorId: producerId,
        eventType: "PRODUCER_CREATED",
        notes: "Producer catalog product registered",
        metadata: { productId: product.id },
      },
    }),
  ]);

  return prisma.product.findUnique({ where: { id: product.id } });
};

// List Products
export const listProducerProducts = async (
  producerId: string,
  status?: string,
) => {
  const products = await prisma.product.findMany({
    where: {
      producerId,
      ...(status ? { status: status as ProductStatus } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return products;
};
