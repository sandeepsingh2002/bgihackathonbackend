import prisma from "../../config/db";
import { comparePassword } from "../../utils/hash";
import {
  signAccessToken,
  signRefreshToken,
  getRefreshTokenExpiry,
} from "../../utils/jwt";
type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
type ProductStatus = "DRAFT" | "ACTIVE" | "RECALLED" | "EXPIRED" | "SOLD";

// Login Admin
export const loginAdmin = async (email: string, password: string) => {
  const admin = await prisma.admin.findUnique({
    where: { email },
  });

  if (!admin) {
    throw new Error("Invalid credentials");
  }

  const isPasswordValid = await comparePassword(password, admin.passwordHash);

  if (!isPasswordValid) {
    throw new Error("Invalid credentials");
  }

  const accessToken = signAccessToken({
    sub: admin.id,
    entityType: "ADMIN",
  });

  const refreshToken = signRefreshToken({
    sub: admin.id,
    entityType: "ADMIN",
  });

  // Store refresh token
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      entityId: admin.id,
      entityType: "ADMIN",
      expiresAt: getRefreshTokenExpiry(),
    },
  });

  return {
    admin: {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      isSuperAdmin: admin.isSuperAdmin,
    },
    accessToken,
    refreshToken,
  };
};

// Get Admin Account
export const getAdminAccount = async (adminId: string) => {
  const admin = await prisma.admin.findUnique({
    where: { id: adminId },
    select: {
      id: true,
      email: true,
      name: true,
      isSuperAdmin: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!admin) {
    throw new Error("Admin not found");
  }

  return admin;
};

// ─────────────────────────────────────────
// PRODUCER MANAGEMENT
// ─────────────────────────────────────────

export const listProducers = async (
  verificationStatus?: VerificationStatus,
  page: number = 1,
  limit: number = 20,
) => {
  const skip = (page - 1) * limit;

  const where = verificationStatus ? { verificationStatus } : {};

  const [producers, total] = await Promise.all([
    prisma.producer.findMany({
      where,
      select: {
        id: true,
        email: true,
        isProfileComplete: true,
        verificationStatus: true,
        verifiedAt: true,
        createdAt: true,
        profile: {
          select: {
            businessName: true,
            producerType: true,
            city: true,
            state: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.producer.count({ where }),
  ]);

  return {
    data: producers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getProducerDetail = async (producerId: string) => {
  const producer = await prisma.producer.findUnique({
    where: { id: producerId },
    include: {
      profile: true,
      verifiedBy: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
      _count: {
        select: {
          rawMaterialLots: true,
          products: true,
        },
      },
    },
  });

  if (!producer) {
    throw new Error("Producer not found");
  }

  return producer;
};

export const verifyProducer = async (
  producerId: string,
  adminId: string,
  action: "VERIFIED" | "REJECTED",
  _reason?: string,
) => {
  const producer = await prisma.producer.findUnique({
    where: { id: producerId },
  });

  if (!producer) {
    throw new Error("Producer not found");
  }

  if (!producer.isProfileComplete) {
    throw new Error("Cannot verify producer without completed profile");
  }

  const producer_updated = await prisma.producer.update({
    where: { id: producerId },
    data: {
      verificationStatus: action,
      verifiedById: adminId,
      verifiedAt: new Date(),
    },
    include: {
      profile: true,
      verifiedBy: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  // TODO: Send notification/email to producer about verification status
  // Could also store reason in a separate verification log table if needed

  return producer_updated;
};

// ─────────────────────────────────────────
// MANUFACTURER MANAGEMENT
// ─────────────────────────────────────────

export const listManufacturers = async (
  verificationStatus?: VerificationStatus,
  page: number = 1,
  limit: number = 20,
) => {
  const skip = (page - 1) * limit;

  const where = verificationStatus ? { verificationStatus } : {};

  const [manufacturers, total] = await Promise.all([
    prisma.manufacturer.findMany({
      where,
      select: {
        id: true,
        email: true,
        isProfileComplete: true,
        verificationStatus: true,
        verifiedAt: true,
        createdAt: true,
        profile: {
          select: {
            businessName: true,
            manufacturerType: true,
            city: true,
            state: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.manufacturer.count({ where }),
  ]);

  return {
    data: manufacturers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getManufacturerDetail = async (manufacturerId: string) => {
  const manufacturer = await prisma.manufacturer.findUnique({
    where: { id: manufacturerId },
    include: {
      profile: true,
      verifiedBy: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
      _count: {
        select: {
          products: true,
        },
      },
    },
  });

  if (!manufacturer) {
    throw new Error("Manufacturer not found");
  }

  return manufacturer;
};

export const verifyManufacturer = async (
  manufacturerId: string,
  adminId: string,
  action: "VERIFIED" | "REJECTED",
  _reason?: string,
) => {
  const manufacturer = await prisma.manufacturer.findUnique({
    where: { id: manufacturerId },
  });

  if (!manufacturer) {
    throw new Error("Manufacturer not found");
  }

  if (!manufacturer.isProfileComplete) {
    throw new Error("Cannot verify manufacturer without completed profile");
  }

  const manufacturer_updated = await prisma.manufacturer.update({
    where: { id: manufacturerId },
    data: {
      verificationStatus: action,
      verifiedById: adminId,
      verifiedAt: new Date(),
    },
    include: {
      profile: true,
      verifiedBy: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  return manufacturer_updated;
};

// ─────────────────────────────────────────
// DISTRIBUTOR MANAGEMENT
// ─────────────────────────────────────────

export const listDistributors = async (
  verificationStatus?: VerificationStatus,
  page: number = 1,
  limit: number = 20,
) => {
  const skip = (page - 1) * limit;

  const where = verificationStatus ? { verificationStatus } : {};

  const [distributors, total] = await Promise.all([
    prisma.distributor.findMany({
      where,
      select: {
        id: true,
        email: true,
        isProfileComplete: true,
        verificationStatus: true,
        verifiedAt: true,
        createdAt: true,
        profile: {
          select: {
            businessName: true,
            distributorType: true,
            city: true,
            state: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.distributor.count({ where }),
  ]);

  return {
    data: distributors,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getDistributorDetail = async (distributorId: string) => {
  const distributor = await prisma.distributor.findUnique({
    where: { id: distributorId },
    include: {
      profile: true,
      verifiedBy: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
      _count: {
        select: {
          warehouses: true,
        },
      },
    },
  });

  if (!distributor) {
    throw new Error("Distributor not found");
  }

  return distributor;
};

export const verifyDistributor = async (
  distributorId: string,
  adminId: string,
  action: "VERIFIED" | "REJECTED",
  _reason?: string,
) => {
  const distributor = await prisma.distributor.findUnique({
    where: { id: distributorId },
  });

  if (!distributor) {
    throw new Error("Distributor not found");
  }

  if (!distributor.isProfileComplete) {
    throw new Error("Cannot verify distributor without completed profile");
  }

  const distributor_updated = await prisma.distributor.update({
    where: { id: distributorId },
    data: {
      verificationStatus: action,
      verifiedById: adminId,
      verifiedAt: new Date(),
    },
    include: {
      profile: true,
      verifiedBy: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  return distributor_updated;
};

// ─────────────────────────────────────────
// RETAILER MANAGEMENT
// ─────────────────────────────────────────

export const listRetailers = async (
  verificationStatus?: VerificationStatus,
  page: number = 1,
  limit: number = 20,
) => {
  const skip = (page - 1) * limit;

  const where = verificationStatus ? { verificationStatus } : {};

  const [retailers, total] = await Promise.all([
    prisma.retailer.findMany({
      where,
      select: {
        id: true,
        email: true,
        isProfileComplete: true,
        verificationStatus: true,
        verifiedAt: true,
        createdAt: true,
        profile: {
          select: {
            businessName: true,
            retailerType: true,
            city: true,
            state: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.retailer.count({ where }),
  ]);

  return {
    data: retailers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getRetailerDetail = async (retailerId: string) => {
  const retailer = await prisma.retailer.findUnique({
    where: { id: retailerId },
    include: {
      profile: true,
      verifiedBy: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
      _count: {
        select: {
          stores: true,
        },
      },
    },
  });

  if (!retailer) {
    throw new Error("Retailer not found");
  }

  return retailer;
};

export const verifyRetailer = async (
  retailerId: string,
  adminId: string,
  action: "VERIFIED" | "REJECTED",
  _reason?: string,
) => {
  const retailer = await prisma.retailer.findUnique({
    where: { id: retailerId },
  });

  if (!retailer) {
    throw new Error("Retailer not found");
  }

  if (!retailer.isProfileComplete) {
    throw new Error("Cannot verify retailer without completed profile");
  }

  const retailer_updated = await prisma.retailer.update({
    where: { id: retailerId },
    data: {
      verificationStatus: action,
      verifiedById: adminId,
      verifiedAt: new Date(),
    },
    include: {
      profile: true,
      verifiedBy: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  return retailer_updated;
};

// ─────────────────────────────────────────
// PRODUCT MANAGEMENT
// ─────────────────────────────────────────

export const listProducts = async (
  search?: string,
  status?: ProductStatus,
  page: number = 1,
  limit: number = 20,
) => {
  const skip = (page - 1) * limit;

  const where: any = {};

  if (status) {
    where.status = status;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { uniqueProductId: { contains: search, mode: "insensitive" } },
      { batchNumber: { contains: search, mode: "insensitive" } },
      { category: { contains: search, mode: "insensitive" } },
    ];
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: {
        id: true,
        uniqueProductId: true,
        name: true,
        category: true,
        brand: true,
        batchNumber: true,
        status: true,
        manufacturingDate: true,
        expiryDate: true,
        createdAt: true,
        producer: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                businessName: true,
              },
            },
          },
        },
        manufacturer: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                businessName: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    data: products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const recallProduct = async (
  productId: string,
  adminId: string,
  reason: string,
) => {
  const product = await prisma.product.findUnique({
    where: { id: productId },
  });

  if (!product) {
    throw new Error("Product not found");
  }

  const product_updated = await prisma.product.update({
    where: { id: productId },
    data: {
      status: "RECALLED",
    },
  });

  await prisma.chainEvent.create({
    data: {
      traceId: product.traceId,
      productionBatchId: null,
      actorType: "ADMIN",
      actorId: adminId,
      eventType: "RECALLED",
      notes: `Product recalled by admin. Reason: ${reason}`,
      metadata: { productId },
    },
  });

  // TODO: Send notifications to all entities in the supply chain
  // TODO: Alert consumers who scanned this product

  return product_updated;
};

// ─────────────────────────────────────────
// LOGS AND EVENTS
// ─────────────────────────────────────────

export const getScanLogs = async (page: number = 1, limit: number = 20) => {
  const skip = (page - 1) * limit;

  const [scanLogs, total] = await Promise.all([
    prisma.scanLog.findMany({
      select: {
        id: true,
        scannedAt: true,
        scannerRole: true,
        scannedById: true,
        geoLat: true,
        geoLng: true,
        ipAddress: true,
        deviceInfo: true,
        product: {
          select: {
            id: true,
            uniqueProductId: true,
            name: true,
            batchNumber: true,
            status: true,
          },
        },
        consumer: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
      orderBy: { scannedAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.scanLog.count(),
  ]);

  return {
    data: scanLogs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getChainEvents = async (page: number = 1, limit: number = 20) => {
  const skip = (page - 1) * limit;

  const [chainEvents, total] = await Promise.all([
    prisma.chainEvent.findMany({
      select: {
        id: true,
        traceId: true,
        eventType: true,
        actorType: true,
        actorId: true,
        createdAt: true,
        notes: true,
        metadata: true,
        productionBatchId: true,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.chainEvent.count(),
  ]);

  return {
    data: chainEvents,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/** @deprecated Use getChainEvents; kept for admin route compatibility */
export const getBatchEvents = getChainEvents;

// ─────────────────────────────────────────
// DASHBOARD STATS
// ─────────────────────────────────────────

export const getDashboardStats = async () => {
  const [
    producersCount,
    manufacturersCount,
    distributorsCount,
    retailersCount,
    consumersCount,
    productsCount,
    activeProductsCount,
    recalledProductsCount,
    scansCount,
    scansToday,
    chainEventsCount,
    pendingVerificationsCount,
    storageAlertsCount,
  ] = await Promise.all([
    prisma.producer.count(),
    prisma.manufacturer.count(),
    prisma.distributor.count(),
    prisma.retailer.count(),
    prisma.consumer.count(),
    prisma.product.count(),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.product.count({ where: { status: "RECALLED" } }),
    prisma.scanLog.count(),
    prisma.scanLog.count({
      where: {
        scannedAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
        },
      },
    }),
    prisma.chainEvent.count(),
    // Count all pending verifications across all entity types
    Promise.all([
      prisma.producer.count({ where: { verificationStatus: "PENDING" } }),
      prisma.manufacturer.count({ where: { verificationStatus: "PENDING" } }),
      prisma.distributor.count({ where: { verificationStatus: "PENDING" } }),
      prisma.retailer.count({ where: { verificationStatus: "PENDING" } }),
    ]).then((counts) =>
      counts.reduce((sum: number, count: number) => sum + count, 0),
    ),
    prisma.storageCondition.count({ where: { isAlert: true } }),
  ]);

  // Get recent activity
  const recentScans = await prisma.scanLog.findMany({
    take: 5,
    orderBy: { scannedAt: "desc" },
    select: {
      id: true,
      scannedAt: true,
      scannerRole: true,
      product: {
        select: {
          uniqueProductId: true,
          name: true,
        },
      },
    },
  });

  const recentEvents = await prisma.chainEvent.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      eventType: true,
      createdAt: true,
      traceId: true,
    },
  });

  return {
    entities: {
      producers: producersCount,
      manufacturers: manufacturersCount,
      distributors: distributorsCount,
      retailers: retailersCount,
      consumers: consumersCount,
      total:
        producersCount +
        manufacturersCount +
        distributorsCount +
        retailersCount +
        consumersCount,
    },
    products: {
      total: productsCount,
      active: activeProductsCount,
      recalled: recalledProductsCount,
    },
    scans: {
      total: scansCount,
      today: scansToday,
    },
    events: {
      total: chainEventsCount,
    },
    alerts: {
      pendingVerifications: pendingVerificationsCount,
      storageAlerts: storageAlertsCount,
      total: pendingVerificationsCount + storageAlertsCount,
    },
    recentActivity: {
      scans: recentScans,
      events: recentEvents,
    },
  };
};
