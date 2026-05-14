import prisma from "../../config/db";
import { hashPassword, comparePassword } from "../../utils/hash";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  getRefreshTokenExpiry,
} from "../../utils/jwt";
import { DistributorType } from "@prisma/client";

export interface RegisterInput {
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdatePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface CreateProfileInput {
  businessName: string;
  distributorType: DistributorType;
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
  fleetSize?: number;
  coldChainCapable?: boolean;
  coverageStates?: string[];
}

export interface UpdateProfileInput extends Partial<CreateProfileInput> {}

export interface CreateWarehouseInput {
  name: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  geoLat?: number;
  geoLng?: number;
  capacityMT?: number;
  isColdStorage?: boolean;
  minTempCelsius?: number;
  maxTempCelsius?: number;
}

export interface UpdateWarehouseInput extends Partial<CreateWarehouseInput> {}

export interface LogStorageConditionInput {
  productId: string;
  temperatureCelsius?: number;
  humidityPercent?: number;
  lightLux?: number;
  notes?: string;
}

export class DistributorService {
  async register(input: RegisterInput) {
    const existingDistributor = await prisma.distributor.findUnique({
      where: { email: input.email },
    });

    if (existingDistributor) {
      throw new Error("Email already registered");
    }

    const passwordHash = await hashPassword(input.password);

    const distributor = await prisma.distributor.create({
      data: {
        email: input.email,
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

    return distributor;
  }

  async login(input: LoginInput) {
    const distributor = await prisma.distributor.findUnique({
      where: { email: input.email },
    });

    if (!distributor) {
      throw new Error("Invalid credentials");
    }

    const isValidPassword = await comparePassword(
      input.password,
      distributor.passwordHash,
    );

    if (!isValidPassword) {
      throw new Error("Invalid credentials");
    }

    const accessToken = signAccessToken({
      sub: distributor.id,
      entityType: "DISTRIBUTOR",
    });

    const refreshToken = signRefreshToken({
      sub: distributor.id,
      entityType: "DISTRIBUTOR",
    });

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        entityId: distributor.id,
        entityType: "DISTRIBUTOR",
        expiresAt: getRefreshTokenExpiry(),
      },
    });

    return {
      accessToken,
      refreshToken,
      distributor: {
        id: distributor.id,
        email: distributor.email,
        isProfileComplete: distributor.isProfileComplete,
        verificationStatus: distributor.verificationStatus,
      },
    };
  }

  async refreshToken(token: string) {
    const payload = verifyRefreshToken(token);

    const storedToken = await prisma.refreshToken.findUnique({
      where: { token },
    });

    if (
      !storedToken ||
      storedToken.revoked ||
      storedToken.expiresAt < new Date()
    ) {
      throw new Error("Invalid or expired refresh token");
    }

    if (storedToken.entityType !== "DISTRIBUTOR") {
      throw new Error("Invalid token for distributor");
    }

    const distributor = await prisma.distributor.findUnique({
      where: { id: payload.sub },
    });

    if (!distributor) {
      throw new Error("Distributor not found");
    }

    const accessToken = signAccessToken({
      sub: distributor.id,
      entityType: "DISTRIBUTOR",
    });

    const newRefreshToken = signRefreshToken({
      sub: distributor.id,
      entityType: "DISTRIBUTOR",
    });

    await prisma.refreshToken.update({
      where: { token },
      data: { revoked: true },
    });

    await prisma.refreshToken.create({
      data: {
        token: newRefreshToken,
        entityId: distributor.id,
        entityType: "DISTRIBUTOR",
        expiresAt: getRefreshTokenExpiry(),
      },
    });

    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  async logout(token: string) {
    await prisma.refreshToken.updateMany({
      where: {
        token,
        revoked: false,
      },
      data: {
        revoked: true,
      },
    });

    return { message: "Logged out successfully" };
  }

  async getMe(distributorId: string) {
    const distributor = await prisma.distributor.findUnique({
      where: { id: distributorId },
      select: {
        id: true,
        email: true,
        isProfileComplete: true,
        verificationStatus: true,
        verifiedAt: true,
        createdAt: true,
        updatedAt: true,
        profile: true,
      },
    });

    if (!distributor) {
      throw new Error("Distributor not found");
    }

    return distributor;
  }

  async updatePassword(distributorId: string, input: UpdatePasswordInput) {
    const distributor = await prisma.distributor.findUnique({
      where: { id: distributorId },
    });

    if (!distributor) {
      throw new Error("Distributor not found");
    }

    const isValidPassword = await comparePassword(
      input.currentPassword,
      distributor.passwordHash,
    );

    if (!isValidPassword) {
      throw new Error("Current password is incorrect");
    }

    const newPasswordHash = await hashPassword(input.newPassword);

    await prisma.distributor.update({
      where: { id: distributorId },
      data: { passwordHash: newPasswordHash },
    });

    await prisma.refreshToken.updateMany({
      where: {
        entityId: distributorId,
        entityType: "DISTRIBUTOR",
        revoked: false,
      },
      data: { revoked: true },
    });

    return { message: "Password updated successfully" };
  }

  async createProfile(distributorId: string, input: CreateProfileInput) {
    const existingProfile = await prisma.distributorProfile.findUnique({
      where: { distributorId },
    });

    if (existingProfile) {
      throw new Error("Profile already exists");
    }

    const profile = await prisma.distributorProfile.create({
      data: {
        distributorId,
        businessName: input.businessName,
        distributorType: input.distributorType,
        registrationNo: input.registrationNo,
        gstNumber: input.gstNumber,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        country: input.country || "India",
        geoLat: input.geoLat,
        geoLng: input.geoLng,
        contactPersonName: input.contactPersonName,
        contactPhone: input.contactPhone,
        website: input.website,
        businessLicenseUrl: input.businessLicenseUrl,
        certificationUrls: input.certificationUrls || [],
        fleetSize: input.fleetSize,
        coldChainCapable: input.coldChainCapable || false,
        coverageStates: input.coverageStates || [],
      },
    });

    await prisma.distributor.update({
      where: { id: distributorId },
      data: { isProfileComplete: true },
    });

    return profile;
  }

  async updateProfile(distributorId: string, input: UpdateProfileInput) {
    const existingProfile = await prisma.distributorProfile.findUnique({
      where: { distributorId },
    });

    if (!existingProfile) {
      throw new Error("Profile not found. Create profile first.");
    }

    const profile = await prisma.distributorProfile.update({
      where: { distributorId },
      data: {
        ...input,
        certificationUrls:
          input.certificationUrls !== undefined
            ? input.certificationUrls
            : undefined,
        coverageStates:
          input.coverageStates !== undefined ? input.coverageStates : undefined,
      },
    });

    return profile;
  }

  async getProfile(distributorId: string) {
    const profile = await prisma.distributorProfile.findUnique({
      where: { distributorId },
    });

    if (!profile) {
      throw new Error("Profile not found");
    }

    return profile;
  }

  async createWarehouse(distributorId: string, input: CreateWarehouseInput) {
    const warehouse = await prisma.warehouse.create({
      data: {
        distributorId,
        name: input.name,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        geoLat: input.geoLat,
        geoLng: input.geoLng,
        capacityMT: input.capacityMT,
        isColdStorage: input.isColdStorage || false,
        minTempCelsius: input.minTempCelsius,
        maxTempCelsius: input.maxTempCelsius,
      },
    });

    return warehouse;
  }

  async updateWarehouse(
    distributorId: string,
    warehouseId: string,
    input: UpdateWarehouseInput,
  ) {
    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: warehouseId,
        distributorId,
      },
    });

    if (!warehouse) {
      throw new Error("Warehouse not found or access denied");
    }

    const updatedWarehouse = await prisma.warehouse.update({
      where: { id: warehouseId },
      data: input,
    });

    return updatedWarehouse;
  }

  async deleteWarehouse(distributorId: string, warehouseId: string) {
    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: warehouseId,
        distributorId,
      },
    });

    if (!warehouse) {
      throw new Error("Warehouse not found or access denied");
    }

    await prisma.warehouse.delete({
      where: { id: warehouseId },
    });

    return { message: "Warehouse deleted successfully" };
  }

  async getWarehouses(distributorId: string) {
    const warehouses = await prisma.warehouse.findMany({
      where: { distributorId },
      orderBy: { createdAt: "desc" },
    });

    return warehouses;
  }

  async getWarehouse(distributorId: string, warehouseId: string) {
    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: warehouseId,
        distributorId,
      },
    });

    if (!warehouse) {
      throw new Error("Warehouse not found or access denied");
    }

    return warehouse;
  }

  async logStorageCondition(
    distributorId: string,
    warehouseId: string,
    input: LogStorageConditionInput,
  ) {
    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: warehouseId,
        distributorId,
      },
    });

    if (!warehouse) {
      throw new Error("Warehouse not found or access denied");
    }

    let isAlert = false;
    let alertMessage: string | undefined;

    if (warehouse.isColdStorage && input.temperatureCelsius !== undefined) {
      if (
        warehouse.minTempCelsius !== null &&
        input.temperatureCelsius < warehouse.minTempCelsius
      ) {
        isAlert = true;
        alertMessage = `Temperature ${input.temperatureCelsius}°C is below minimum ${warehouse.minTempCelsius}°C`;
      } else if (
        warehouse.maxTempCelsius !== null &&
        input.temperatureCelsius > warehouse.maxTempCelsius
      ) {
        isAlert = true;
        alertMessage = `Temperature ${input.temperatureCelsius}°C is above maximum ${warehouse.maxTempCelsius}°C`;
      }
    }

    const condition = await prisma.storageCondition.create({
      data: {
        productId: input.productId,
        warehouseId,
        temperatureCelsius: input.temperatureCelsius,
        humidityPercent: input.humidityPercent,
        lightLux: input.lightLux,
        notes: input.notes,
        isAlert,
        alertMessage,
      },
    });

    return condition;
  }

  async getStorageConditions(
    distributorId: string,
    warehouseId: string,
    productId?: string,
  ) {
    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: warehouseId,
        distributorId,
      },
    });

    if (!warehouse) {
      throw new Error("Warehouse not found or access denied");
    }

    const conditions = await prisma.storageCondition.findMany({
      where: {
        warehouseId,
        ...(productId && { productId }),
      },
      orderBy: { recordedAt: "desc" },
      include: {
        product: {
          select: {
            id: true,
            batchNumber: true,
            name: true,
          },
        },
      },
    });

    return conditions;
  }
}

export const distributorService = new DistributorService();
