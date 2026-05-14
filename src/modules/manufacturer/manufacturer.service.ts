import prisma from "../../config/db";
import { hashPassword, comparePassword } from "../../utils/hash";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  getRefreshTokenExpiry,
} from "../../utils/jwt";
import { generateUniqueProductId } from "../../utils/uniqueId";
import { generateProductTraceId } from "../../utils/traceId";
import { signQrPayload } from "../../utils/traceQr";
import { generateQRCode } from "../../utils/qr";
import {
  getPagination,
  createPaginatedResponse,
  PaginatedResponse,
} from "../../utils/paginate";

export interface RegisterManufacturerInput {
  email: string;
  password: string;
}

export interface LoginManufacturerInput {
  email: string;
  password: string;
}

export interface CreateProfileInput {
  businessName: string;
  manufacturerType: string;
  registrationNo?: string;
  gstNumber?: string;
  fssaiLicenseNo?: string;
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
  facilityPhotosUrls?: string[];
  productCategories?: string[];
  certifications?: string[];
  annualCapacity?: string;
}

export interface UpdateProfileInput extends Partial<CreateProfileInput> {}

export interface CreateProductInput {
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
  barcodeValue?: string;
}

export interface UpdateProductInput {
  name?: string;
  description?: string;
  category?: string;
  subCategory?: string;
  brand?: string;
  skuCode?: string;
  weight?: number;
  dimensions?: string;
  packagingType?: string;
  fssaiApprovalNo?: string;
  countryOfOrigin?: string;
  hsnCode?: string;
}

export class ManufacturerService {
  async register(data: RegisterManufacturerInput) {
    const existingManufacturer = await prisma.manufacturer.findUnique({
      where: { email: data.email },
    });

    if (existingManufacturer) {
      throw new Error("Email already registered");
    }

    const passwordHash = await hashPassword(data.password);

    const manufacturer = await prisma.manufacturer.create({
      data: {
        email: data.email,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        isProfileComplete: true,
        verificationStatus: true,
        createdAt: true,
      },
    });

    const accessToken = signAccessToken({
      sub: manufacturer.id,
      entityType: "MANUFACTURER",
    });

    const refreshToken = signRefreshToken({
      sub: manufacturer.id,
      entityType: "MANUFACTURER",
    });

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        entityId: manufacturer.id,
        entityType: "MANUFACTURER",
        expiresAt: getRefreshTokenExpiry(),
      },
    });

    return {
      manufacturer,
      accessToken,
      refreshToken,
    };
  }

  async login(data: LoginManufacturerInput) {
    const manufacturer = await prisma.manufacturer.findUnique({
      where: { email: data.email },
    });

    if (!manufacturer) {
      throw new Error("Invalid credentials");
    }

    const isPasswordValid = await comparePassword(
      data.password,
      manufacturer.passwordHash,
    );

    if (!isPasswordValid) {
      throw new Error("Invalid credentials");
    }

    const accessToken = signAccessToken({
      sub: manufacturer.id,
      entityType: "MANUFACTURER",
    });

    const refreshToken = signRefreshToken({
      sub: manufacturer.id,
      entityType: "MANUFACTURER",
    });

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        entityId: manufacturer.id,
        entityType: "MANUFACTURER",
        expiresAt: getRefreshTokenExpiry(),
      },
    });

    return {
      manufacturer: {
        id: manufacturer.id,
        email: manufacturer.email,
        isProfileComplete: manufacturer.isProfileComplete,
        verificationStatus: manufacturer.verificationStatus,
        createdAt: manufacturer.createdAt,
      },
      accessToken,
      refreshToken,
    };
  }

  async refreshToken(token: string) {
    const payload = verifyRefreshToken(token);

    const storedToken = await prisma.refreshToken.findFirst({
      where: {
        token,
        entityId: payload.sub,
        entityType: "MANUFACTURER",
        revoked: false,
        expiresAt: {
          gte: new Date(),
        },
      },
    });

    if (!storedToken) {
      throw new Error("Invalid or expired refresh token");
    }

    const manufacturer = await prisma.manufacturer.findUnique({
      where: { id: payload.sub },
    });

    if (!manufacturer) {
      throw new Error("Manufacturer not found");
    }

    const accessToken = signAccessToken({
      sub: manufacturer.id,
      entityType: "MANUFACTURER",
    });

    const newRefreshToken = signRefreshToken({
      sub: manufacturer.id,
      entityType: "MANUFACTURER",
    });

    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revoked: true },
    });

    await prisma.refreshToken.create({
      data: {
        token: newRefreshToken,
        entityId: manufacturer.id,
        entityType: "MANUFACTURER",
        expiresAt: getRefreshTokenExpiry(),
      },
    });

    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  async logout(manufacturerId: string, token: string) {
    await prisma.refreshToken.updateMany({
      where: {
        token,
        entityId: manufacturerId,
        entityType: "MANUFACTURER",
      },
      data: {
        revoked: true,
      },
    });

    return { message: "Logged out successfully" };
  }

  async getAccount(manufacturerId: string) {
    const manufacturer = await prisma.manufacturer.findUnique({
      where: { id: manufacturerId },
      select: {
        id: true,
        email: true,
        isProfileComplete: true,
        verificationStatus: true,
        verifiedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!manufacturer) {
      throw new Error("Manufacturer not found");
    }

    return manufacturer;
  }

  async changePassword(
    manufacturerId: string,
    oldPassword: string,
    newPassword: string,
  ) {
    const manufacturer = await prisma.manufacturer.findUnique({
      where: { id: manufacturerId },
    });

    if (!manufacturer) {
      throw new Error("Manufacturer not found");
    }

    const isPasswordValid = await comparePassword(
      oldPassword,
      manufacturer.passwordHash,
    );

    if (!isPasswordValid) {
      throw new Error("Current password is incorrect");
    }

    const newPasswordHash = await hashPassword(newPassword);

    await prisma.manufacturer.update({
      where: { id: manufacturerId },
      data: { passwordHash: newPasswordHash },
    });

    await prisma.refreshToken.updateMany({
      where: {
        entityId: manufacturerId,
        entityType: "MANUFACTURER",
        revoked: false,
      },
      data: {
        revoked: true,
      },
    });

    return { message: "Password changed successfully" };
  }

  async createProfile(manufacturerId: string, data: CreateProfileInput) {
    const manufacturer = await prisma.manufacturer.findUnique({
      where: { id: manufacturerId },
      include: { profile: true },
    });

    if (!manufacturer) {
      throw new Error("Manufacturer not found");
    }

    if (manufacturer.profile) {
      throw new Error("Profile already exists");
    }

    const profile = await prisma.manufacturerProfile.create({
      data: {
        manufacturerId,
        businessName: data.businessName,
        manufacturerType: data.manufacturerType as any,
        registrationNo: data.registrationNo,
        gstNumber: data.gstNumber,
        fssaiLicenseNo: data.fssaiLicenseNo,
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
        facilityPhotosUrls: data.facilityPhotosUrls || [],
        productCategories: data.productCategories || [],
        certifications: data.certifications || [],
        annualCapacity: data.annualCapacity,
      },
    });

    await prisma.manufacturer.update({
      where: { id: manufacturerId },
      data: { isProfileComplete: true },
    });

    return profile;
  }

  async getProfile(manufacturerId: string) {
    const profile = await prisma.manufacturerProfile.findUnique({
      where: { manufacturerId },
    });

    if (!profile) {
      throw new Error("Profile not found");
    }

    return profile;
  }

  async updateProfile(manufacturerId: string, data: UpdateProfileInput) {
    const profile = await prisma.manufacturerProfile.findUnique({
      where: { manufacturerId },
    });

    if (!profile) {
      throw new Error("Profile not found");
    }

    const updateData: any = {};

    if (data.businessName !== undefined)
      updateData.businessName = data.businessName;
    if (data.manufacturerType !== undefined)
      updateData.manufacturerType = data.manufacturerType;
    if (data.registrationNo !== undefined)
      updateData.registrationNo = data.registrationNo;
    if (data.gstNumber !== undefined) updateData.gstNumber = data.gstNumber;
    if (data.fssaiLicenseNo !== undefined)
      updateData.fssaiLicenseNo = data.fssaiLicenseNo;
    if (data.addressLine1 !== undefined)
      updateData.addressLine1 = data.addressLine1;
    if (data.addressLine2 !== undefined)
      updateData.addressLine2 = data.addressLine2;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.state !== undefined) updateData.state = data.state;
    if (data.pincode !== undefined) updateData.pincode = data.pincode;
    if (data.country !== undefined) updateData.country = data.country;
    if (data.geoLat !== undefined) updateData.geoLat = data.geoLat;
    if (data.geoLng !== undefined) updateData.geoLng = data.geoLng;
    if (data.contactPersonName !== undefined)
      updateData.contactPersonName = data.contactPersonName;
    if (data.contactPhone !== undefined)
      updateData.contactPhone = data.contactPhone;
    if (data.website !== undefined) updateData.website = data.website;
    if (data.businessLicenseUrl !== undefined)
      updateData.businessLicenseUrl = data.businessLicenseUrl;
    if (data.certificationUrls !== undefined)
      updateData.certificationUrls = data.certificationUrls;
    if (data.facilityPhotosUrls !== undefined)
      updateData.facilityPhotosUrls = data.facilityPhotosUrls;
    if (data.productCategories !== undefined)
      updateData.productCategories = data.productCategories;
    if (data.certifications !== undefined)
      updateData.certifications = data.certifications;
    if (data.annualCapacity !== undefined)
      updateData.annualCapacity = data.annualCapacity;

    const updatedProfile = await prisma.manufacturerProfile.update({
      where: { manufacturerId },
      data: updateData,
    });

    return updatedProfile;
  }

  async createProduct(manufacturerId: string, data: CreateProductInput) {
    const uniqueProductId = generateUniqueProductId();
    const traceId = generateProductTraceId();

    const product = await prisma.product.create({
      data: {
        uniqueProductId,
        traceId,
        manufacturerId,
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
        barcodeValue: data.barcodeValue,
        status: "DRAFT",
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
          actorType: "MANUFACTURER",
          actorId: manufacturerId,
          eventType: "MANUFACTURER_PROCESSED",
          notes: "Product created",
          metadata: { productId: product.id },
        },
      }),
    ]);

    return prisma.product.findUnique({ where: { id: product.id } });
  }

  async listProducts(
    manufacturerId: string,
    page: number = 1,
    limit: number = 10,
    status?: string,
  ): Promise<PaginatedResponse<any>> {
    const pagination = getPagination({ page, limit });

    const where: any = {
      manufacturerId,
    };

    if (status) {
      where.status = status;
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          uniqueProductId: true,
          traceId: true,
          name: true,
          category: true,
          subCategory: true,
          brand: true,
          batchNumber: true,
          status: true,
          manufacturingDate: true,
          expiryDate: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.product.count({ where }),
    ]);

    return createPaginatedResponse(
      products,
      total,
      pagination.page,
      pagination.limit,
    );
  }

  async getProduct(manufacturerId: string, productId: string) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        manufacturerId,
      },
      include: {
        storageConditions: true,
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    return product;
  }

  async updateProduct(
    manufacturerId: string,
    productId: string,
    data: UpdateProductInput,
  ) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        manufacturerId,
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    const updateData: any = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined)
      updateData.description = data.description;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.subCategory !== undefined)
      updateData.subCategory = data.subCategory;
    if (data.brand !== undefined) updateData.brand = data.brand;
    if (data.skuCode !== undefined) updateData.skuCode = data.skuCode;
    if (data.weight !== undefined) updateData.weight = data.weight;
    if (data.dimensions !== undefined) updateData.dimensions = data.dimensions;
    if (data.packagingType !== undefined)
      updateData.packagingType = data.packagingType;
    if (data.fssaiApprovalNo !== undefined)
      updateData.fssaiApprovalNo = data.fssaiApprovalNo;
    if (data.countryOfOrigin !== undefined)
      updateData.countryOfOrigin = data.countryOfOrigin;
    if (data.hsnCode !== undefined) updateData.hsnCode = data.hsnCode;

    const updatedProduct = await prisma.product.update({
      where: { id: productId },
      data: updateData,
    });

    return updatedProduct;
  }

  async updateProductStatus(
    manufacturerId: string,
    productId: string,
    status: string,
  ) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        manufacturerId,
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    const updatedProduct = await prisma.product.update({
      where: { id: productId },
      data: { status: status as any },
    });

    await prisma.chainEvent.create({
      data: {
        traceId: product.traceId,
        productionBatchId: null,
        actorType: "MANUFACTURER",
        actorId: manufacturerId,
        eventType: "QUALITY_CHECKED",
        notes: `Status changed to ${status}`,
        metadata: { productId: product.id, status },
      },
    });

    return updatedProduct;
  }

  async deleteProduct(manufacturerId: string, productId: string) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        manufacturerId,
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    if (product.status !== "DRAFT") {
      throw new Error("Only DRAFT products can be deleted");
    }

    await prisma.product.delete({
      where: { id: productId },
    });

    return { message: "Product deleted successfully" };
  }

  async getProductQRCode(manufacturerId: string, productId: string) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        manufacturerId,
      },
      select: {
        qrCodeUrl: true,
        uniqueProductId: true,
        traceId: true,
        name: true,
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    if (!product.qrCodeUrl) {
      throw new Error("QR code not available");
    }

    return {
      qrCodeUrl: product.qrCodeUrl,
      uniqueProductId: product.uniqueProductId,
      traceId: product.traceId,
      name: product.name,
    };
  }

  async getProductTimeline(manufacturerId: string, productId: string) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        manufacturerId,
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    const events = await prisma.chainEvent.findMany({
      where: { traceId: product.traceId },
      orderBy: { createdAt: "desc" },
    });

    return events;
  }
}

export const manufacturerService = new ManufacturerService();
