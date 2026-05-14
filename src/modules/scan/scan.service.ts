import prisma from "../../config/db";
import { EntityType } from "../../utils/jwt";
import { verifyQrSignature } from "../../utils/traceQr";
import { getPublicTrace } from "../trace/trace.service";

interface LogScanData {
  entityId?: string;
  entityType?: EntityType;
  geoLat?: number;
  geoLng?: number;
  deviceInfo?: string;
  scannerRole?: string;
}

const getScannerRole = (
  entityType?: EntityType,
  customRole?: string,
): string => {
  if (customRole) return customRole;
  if (!entityType) return "CONSUMER";

  switch (entityType) {
    case "PRODUCER":
      return "PRODUCER";
    case "MANUFACTURER":
      return "MANUFACTURER";
    case "DISTRIBUTOR":
      return "DISTRIBUTOR";
    case "RETAILER":
      return "RETAILER";
    case "CONSUMER":
      return "CONSUMER";
    case "ADMIN":
      return "ADMIN";
    default:
      return "CONSUMER";
  }
};

async function appendConsumerScanEvent(
  traceId: string,
  batchId: string | null,
  actorId: string,
  actorType: EntityType,
) {
  await prisma.chainEvent.create({
    data: {
      traceId,
      productionBatchId: batchId,
      actorType,
      actorId,
      eventType: "CONSUMER_SCANNED",
      notes: "Public product scan",
    },
  });
}

/**
 * Resolve scan token: uniqueProductId, product traceId, or production batch traceId.
 */
export const scanProduct = async (
  token: string,
  auth?: { id: string; entityType: EntityType },
) => {
  const batch = await prisma.productionBatch.findUnique({
    where: { traceId: token },
  });
  if (batch) {
    if (auth?.id) {
      await appendConsumerScanEvent(batch.traceId, batch.id, auth.id, auth.entityType);
    }
    return getPublicTrace(token);
  }

  const product =
    (await prisma.product.findUnique({
      where: { uniqueProductId: token },
      include: {
        producer: { select: { id: true, email: true } },
        manufacturer: { select: { id: true, email: true } },
      },
    })) ||
    (await prisma.product.findUnique({
      where: { traceId: token },
      include: {
        producer: { select: { id: true, email: true } },
        manufacturer: { select: { id: true, email: true } },
      },
    }));

  if (product) {
    if (auth?.id) {
      await appendConsumerScanEvent(
        product.traceId,
        null,
        auth.id,
        auth.entityType,
      );
    }

    const events = await prisma.chainEvent.findMany({
      where: { traceId: product.traceId },
      orderBy: { createdAt: "asc" },
    });

    let producerDetails = null;
    if (product.producerId) {
      producerDetails = await prisma.producerProfile.findUnique({
        where: { producerId: product.producerId },
        select: {
          businessName: true,
          producerType: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          country: true,
          certifications: true,
          primaryCrops: true,
        },
      });
    }

    let manufacturerDetails = null;
    if (product.manufacturerId) {
      manufacturerDetails = await prisma.manufacturerProfile.findUnique({
        where: { manufacturerId: product.manufacturerId },
        select: {
          businessName: true,
          manufacturerType: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          country: true,
          certifications: true,
        },
      });
    }

    const latestStorageCondition = await prisma.storageCondition.findFirst({
      where: { productId: product.id },
      orderBy: { recordedAt: "desc" },
      include: {
        warehouse: {
          select: {
            id: true,
            name: true,
            addressLine1: true,
            addressLine2: true,
            city: true,
            state: true,
            pincode: true,
          },
        },
      },
    });

    const now = new Date();
    const isExpired = product.expiryDate < now;
    const isRecalled = product.status === "RECALLED";
    const qrOk =
      product.qrSignature &&
      product.qrPayload &&
      verifyQrSignature(product.qrPayload as Record<string, unknown>, product.qrSignature);
    const isAuthentic = !!(product.producerId || product.manufacturerId) && events.length > 0;

    return {
      kind: "PRODUCT" as const,
      product: {
        id: product.id,
        uniqueProductId: product.uniqueProductId,
        traceId: product.traceId,
        name: product.name,
        description: product.description,
        category: product.category,
        subCategory: product.subCategory,
        brand: product.brand,
        skuCode: product.skuCode,
        batchNumber: product.batchNumber,
        unit: product.unit,
        manufacturingDate: product.manufacturingDate,
        expiryDate: product.expiryDate,
        bestBeforeDate: product.bestBeforeDate,
        weight: product.weight,
        dimensions: product.dimensions,
        packagingType: product.packagingType,
        fssaiApprovalNo: product.fssaiApprovalNo,
        countryOfOrigin: product.countryOfOrigin,
        hsnCode: product.hsnCode,
        status: product.status,
        qrCodeUrl: product.qrCodeUrl,
        barcodeUrl: product.barcodeUrl,
        qrAuthentic: qrOk,
      },
      events,
      producer: producerDetails,
      manufacturer: manufacturerDetails,
      latestStorageCondition: latestStorageCondition,
      validation: {
        isAuthentic,
        isExpired,
        isRecalled,
      },
      meta: {
        scannedAt: new Date(),
        scannedBy: auth?.id || "anonymous",
      },
      ...(isRecalled ? { warning: "This product has been recalled" } : {}),
    };
  }

  return getPublicTrace(token);
};

export const logProductScan = async (token: string, data: LogScanData) => {
  const product =
    (await prisma.product.findUnique({
      where: { uniqueProductId: token },
      select: { id: true, traceId: true },
    })) ||
    (await prisma.product.findUnique({
      where: { traceId: token },
      select: { id: true, traceId: true },
    }));

  const batch = await prisma.productionBatch.findUnique({
    where: { traceId: token },
    select: { id: true, traceId: true },
  });

  if (!product && !batch) {
    throw new Error("Product or trace not found");
  }

  const scannerRole = getScannerRole(data.entityType, data.scannerRole);
  const traceId = product?.traceId ?? batch!.traceId;

  const scanLog = await prisma.scanLog.create({
    data: {
      productId: product?.id,
      traceId,
      consumerId: data.entityType === "CONSUMER" ? data.entityId : undefined,
      scannerRole: scannerRole as any,
      scannedById: data.entityId,
      geoLat: data.geoLat,
      geoLng: data.geoLng,
      deviceInfo: data.deviceInfo,
    },
    include: {
      product: {
        select: {
          id: true,
          uniqueProductId: true,
          traceId: true,
          name: true,
          batchNumber: true,
        },
      },
      consumer: {
        select: {
          id: true,
          email: true,
        },
      },
    },
  });

  return scanLog;
};
