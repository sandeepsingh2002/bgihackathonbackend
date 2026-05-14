import prisma from "../../config/db";
import { hashPassword, comparePassword } from "../../utils/hash";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  getRefreshTokenExpiry,
} from "../../utils/jwt";
import { RetailerType } from "@prisma/client";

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
  retailerType: RetailerType;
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
  totalOutlets?: number;
}

export interface UpdateProfileInput extends Partial<CreateProfileInput> {}

export interface CreateRetailStoreInput {
  storeName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  geoLat?: number;
  geoLng?: number;
}

export interface UpdateRetailStoreInput extends Partial<CreateRetailStoreInput> {}

export class RetailerService {
  async register(input: RegisterInput) {
    const existingRetailer = await prisma.retailer.findUnique({
      where: { email: input.email },
    });

    if (existingRetailer) {
      throw new Error("Email already registered");
    }

    const passwordHash = await hashPassword(input.password);

    const retailer = await prisma.retailer.create({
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

    return retailer;
  }

  async login(input: LoginInput) {
    const retailer = await prisma.retailer.findUnique({
      where: { email: input.email },
    });

    if (!retailer) {
      throw new Error("Invalid credentials");
    }

    const isValidPassword = await comparePassword(
      input.password,
      retailer.passwordHash,
    );

    if (!isValidPassword) {
      throw new Error("Invalid credentials");
    }

    const accessToken = signAccessToken({
      sub: retailer.id,
      entityType: "RETAILER",
    });

    const refreshToken = signRefreshToken({
      sub: retailer.id,
      entityType: "RETAILER",
    });

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        entityId: retailer.id,
        entityType: "RETAILER",
        expiresAt: getRefreshTokenExpiry(),
      },
    });

    return {
      accessToken,
      refreshToken,
      retailer: {
        id: retailer.id,
        email: retailer.email,
        isProfileComplete: retailer.isProfileComplete,
        verificationStatus: retailer.verificationStatus,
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

    if (storedToken.entityType !== "RETAILER") {
      throw new Error("Invalid token for retailer");
    }

    const retailer = await prisma.retailer.findUnique({
      where: { id: payload.sub },
    });

    if (!retailer) {
      throw new Error("Retailer not found");
    }

    const accessToken = signAccessToken({
      sub: retailer.id,
      entityType: "RETAILER",
    });

    const newRefreshToken = signRefreshToken({
      sub: retailer.id,
      entityType: "RETAILER",
    });

    await prisma.refreshToken.update({
      where: { token },
      data: { revoked: true },
    });

    await prisma.refreshToken.create({
      data: {
        token: newRefreshToken,
        entityId: retailer.id,
        entityType: "RETAILER",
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

  async getMe(retailerId: string) {
    const retailer = await prisma.retailer.findUnique({
      where: { id: retailerId },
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

    if (!retailer) {
      throw new Error("Retailer not found");
    }

    return retailer;
  }

  async updatePassword(retailerId: string, input: UpdatePasswordInput) {
    const retailer = await prisma.retailer.findUnique({
      where: { id: retailerId },
    });

    if (!retailer) {
      throw new Error("Retailer not found");
    }

    const isValidPassword = await comparePassword(
      input.currentPassword,
      retailer.passwordHash,
    );

    if (!isValidPassword) {
      throw new Error("Current password is incorrect");
    }

    const newPasswordHash = await hashPassword(input.newPassword);

    await prisma.retailer.update({
      where: { id: retailerId },
      data: { passwordHash: newPasswordHash },
    });

    await prisma.refreshToken.updateMany({
      where: {
        entityId: retailerId,
        entityType: "RETAILER",
        revoked: false,
      },
      data: { revoked: true },
    });

    return { message: "Password updated successfully" };
  }

  async createProfile(retailerId: string, input: CreateProfileInput) {
    const existingProfile = await prisma.retailerProfile.findUnique({
      where: { retailerId },
    });

    if (existingProfile) {
      throw new Error("Profile already exists");
    }

    const profile = await prisma.retailerProfile.create({
      data: {
        retailerId,
        businessName: input.businessName,
        retailerType: input.retailerType,
        registrationNo: input.registrationNo,
        gstNumber: input.gstNumber,
        fssaiLicenseNo: input.fssaiLicenseNo,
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
        totalOutlets: input.totalOutlets,
      },
    });

    await prisma.retailer.update({
      where: { id: retailerId },
      data: { isProfileComplete: true },
    });

    return profile;
  }

  async updateProfile(retailerId: string, input: UpdateProfileInput) {
    const existingProfile = await prisma.retailerProfile.findUnique({
      where: { retailerId },
    });

    if (!existingProfile) {
      throw new Error("Profile not found. Create profile first.");
    }

    const profile = await prisma.retailerProfile.update({
      where: { retailerId },
      data: {
        ...input,
        certificationUrls:
          input.certificationUrls !== undefined
            ? input.certificationUrls
            : undefined,
      },
    });

    return profile;
  }

  async getProfile(retailerId: string) {
    const profile = await prisma.retailerProfile.findUnique({
      where: { retailerId },
    });

    if (!profile) {
      throw new Error("Profile not found");
    }

    return profile;
  }

  async createStore(retailerId: string, input: CreateRetailStoreInput) {
    const store = await prisma.retailStore.create({
      data: {
        retailerId,
        storeName: input.storeName,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        geoLat: input.geoLat,
        geoLng: input.geoLng,
      },
    });

    return store;
  }

  async updateStore(
    retailerId: string,
    storeId: string,
    input: UpdateRetailStoreInput,
  ) {
    const store = await prisma.retailStore.findFirst({
      where: {
        id: storeId,
        retailerId,
      },
    });

    if (!store) {
      throw new Error("Store not found or access denied");
    }

    const updatedStore = await prisma.retailStore.update({
      where: { id: storeId },
      data: input,
    });

    return updatedStore;
  }

  async deleteStore(retailerId: string, storeId: string) {
    const store = await prisma.retailStore.findFirst({
      where: {
        id: storeId,
        retailerId,
      },
    });

    if (!store) {
      throw new Error("Store not found or access denied");
    }

    await prisma.retailStore.delete({
      where: { id: storeId },
    });

    return { message: "Store deleted successfully" };
  }

  async getStores(retailerId: string) {
    const stores = await prisma.retailStore.findMany({
      where: { retailerId },
      orderBy: { createdAt: "desc" },
    });

    return stores;
  }

  async getStore(retailerId: string, storeId: string) {
    const store = await prisma.retailStore.findFirst({
      where: {
        id: storeId,
        retailerId,
      },
    });

    if (!store) {
      throw new Error("Store not found or access denied");
    }

    return store;
  }
}

export const retailerService = new RetailerService();
