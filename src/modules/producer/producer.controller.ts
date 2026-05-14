import { Request, Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../../middleware/auth";
import * as producerService from "./producer.service";

// Validation Schemas
const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

const logoutSchema = z.object({
  refreshToken: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

const createProfileSchema = z.object({
  businessName: z.string().min(1, "Business name is required"),
  producerType: z.enum(["FARM", "FISHERY", "ORCHARD", "MINE", "OTHER"]),
  registrationNo: z.string().optional(),
  gstNumber: z.string().optional(),
  addressLine1: z.string().min(1, "Address line 1 is required"),
  addressLine2: z.string().optional(),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  pincode: z.string().min(1, "Pincode is required"),
  country: z.string().optional(),
  geoLat: z.number().optional(),
  geoLng: z.number().optional(),
  contactPersonName: z.string().min(1, "Contact person name is required"),
  contactPhone: z.string().min(1, "Contact phone is required"),
  website: z.string().url().optional().or(z.literal("")),
  businessLicenseUrl: z.string().url().optional().or(z.literal("")),
  certificationUrls: z.array(z.string()).optional(),
  farmPhotosUrls: z.array(z.string()).optional(),
  totalAcres: z.number().positive().optional(),
  primaryCrops: z.array(z.string()).optional(),
  certifications: z.array(z.string()).optional(),
});

const updateProfileSchema = z.object({
  businessName: z.string().min(1).optional(),
  producerType: z
    .enum(["FARM", "FISHERY", "ORCHARD", "MINE", "OTHER"])
    .optional(),
  registrationNo: z.string().optional(),
  gstNumber: z.string().optional(),
  addressLine1: z.string().min(1).optional(),
  addressLine2: z.string().optional(),
  city: z.string().min(1).optional(),
  state: z.string().min(1).optional(),
  pincode: z.string().min(1).optional(),
  country: z.string().optional(),
  geoLat: z.number().optional(),
  geoLng: z.number().optional(),
  contactPersonName: z.string().min(1).optional(),
  contactPhone: z.string().min(1).optional(),
  website: z.string().url().optional().or(z.literal("")),
  businessLicenseUrl: z.string().url().optional().or(z.literal("")),
  certificationUrls: z.array(z.string()).optional(),
  farmPhotosUrls: z.array(z.string()).optional(),
  totalAcres: z.number().positive().optional(),
  primaryCrops: z.array(z.string()).optional(),
  certifications: z.array(z.string()).optional(),
});

const createRawMaterialLotSchema = z.object({
  materialName: z.string().min(1, "Material name is required"),
  materialCategory: z.string().min(1, "Material category is required"),
  unit: z.string().min(1, "Unit is required"),
  quantity: z.number().positive("Quantity must be positive"),
  harvestDate: z.string().datetime().optional().or(z.date()),
  expiryDate: z.string().datetime().optional().or(z.date()),
});

const updateRawMaterialLotSchema = z.object({
  materialName: z.string().min(1).optional(),
  materialCategory: z.string().min(1).optional(),
  unit: z.string().min(1).optional(),
  quantity: z.number().positive().optional(),
  harvestDate: z.string().datetime().optional().or(z.date()),
  expiryDate: z.string().datetime().optional().or(z.date()),
  status: z.string().optional(),
});

const createProductSchema = z.object({
  name: z.string().min(1, "Product name is required"),
  description: z.string().optional(),
  category: z.string().min(1, "Category is required"),
  subCategory: z.string().optional(),
  brand: z.string().optional(),
  skuCode: z.string().optional(),
  batchNumber: z.string().min(1, "Batch number is required"),
  unit: z.string().min(1, "Unit is required"),
  manufacturingDate: z.string().datetime().or(z.date()),
  expiryDate: z.string().datetime().or(z.date()),
  bestBeforeDate: z.string().datetime().optional().or(z.date()),
  weight: z.number().positive().optional(),
  dimensions: z.string().optional(),
  packagingType: z.string().optional(),
  fssaiApprovalNo: z.string().optional(),
  countryOfOrigin: z.string().optional(),
  hsnCode: z.string().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "RECALLED", "EXPIRED", "SOLD"]).optional(),
});

// Controllers

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const validatedData = registerSchema.parse(req.body);
    const producer = await producerService.registerProducer(
      validatedData.email,
      validatedData.password,
    );
    res.status(201).json(producer);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res
      .status(400)
      .json({ error: error.message || "Failed to register producer" });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const validatedData = loginSchema.parse(req.body);
    const result = await producerService.loginProducer(
      validatedData.email,
      validatedData.password,
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(401).json({ error: error.message || "Login failed" });
  }
};

export const refreshToken = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const validatedData = refreshTokenSchema.parse(req.body);
    const result = await producerService.refreshProducerToken(
      validatedData.refreshToken,
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(401).json({ error: error.message || "Failed to refresh token" });
  }
};

export const logout = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const validatedData = logoutSchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    await producerService.logoutProducer(
      req.entity.id,
      validatedData.refreshToken,
    );
    res.status(200).json({ message: "Logged out successfully" });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Logout failed" });
  }
};

export const getAccount = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const producer = await producerService.getProducerAccount(req.entity.id);
    res.status(200).json(producer);
  } catch (error: any) {
    res.status(404).json({ error: error.message || "Producer not found" });
  }
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const validatedData = changePasswordSchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    await producerService.changeProducerPassword(
      req.entity.id,
      validatedData.currentPassword,
      validatedData.newPassword,
    );
    res.status(200).json({ message: "Password changed successfully" });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res
      .status(400)
      .json({ error: error.message || "Failed to change password" });
  }
};

export const createProfile = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const validatedData = createProfileSchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const profile = await producerService.createProducerProfile(
      req.entity.id,
      validatedData,
    );
    res.status(201).json(profile);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res
      .status(400)
      .json({ error: error.message || "Failed to create profile" });
  }
};

export const getProfile = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const profile = await producerService.getProducerProfile(req.entity.id);
    res.status(200).json(profile);
  } catch (error: any) {
    res.status(404).json({ error: error.message || "Profile not found" });
  }
};

export const updateProfile = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const validatedData = updateProfileSchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const profile = await producerService.updateProducerProfile(
      req.entity.id,
      validatedData,
    );
    res.status(200).json(profile);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res
      .status(400)
      .json({ error: error.message || "Failed to update profile" });
  }
};

export const createRawMaterialLot = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const validatedData = createRawMaterialLotSchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    const data = {
      ...validatedData,
      harvestDate: validatedData.harvestDate
        ? new Date(validatedData.harvestDate as string)
        : undefined,
      expiryDate: validatedData.expiryDate
        ? new Date(validatedData.expiryDate as string)
        : undefined,
    };

    const lot = await producerService.createRawMaterialLot(req.entity.id, data);
    res.status(201).json({
      traceId: lot.traceId,
      lotNumber: lot.lotNumber,
      qrCodeUrl: lot.qrCodeUrl,
      id: lot.id,
      materialName: lot.materialName,
      materialCategory: lot.materialCategory,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res
      .status(400)
      .json({ error: error.message || "Failed to create raw material lot" });
  }
};

export const listRawMaterialLots = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const lots = await producerService.listRawMaterialLots(req.entity.id);
    res.status(200).json(lots);
  } catch (error: any) {
    res
      .status(400)
      .json({ error: error.message || "Failed to list raw material lots" });
  }
};

export const getRawMaterialLot = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const lot = await producerService.getRawMaterialLot(req.entity.id, id);
    res.status(200).json(lot);
  } catch (error: any) {
    res.status(404).json({ error: error.message || "Raw material lot not found" });
  }
};

export const updateRawMaterialLot = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const validatedData = updateRawMaterialLotSchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    const data = {
      ...validatedData,
      harvestDate: validatedData.harvestDate
        ? new Date(validatedData.harvestDate as string)
        : undefined,
      expiryDate: validatedData.expiryDate
        ? new Date(validatedData.expiryDate as string)
        : undefined,
    };

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const lot = await producerService.updateRawMaterialLot(
      req.entity.id,
      id,
      data,
    );
    res.status(200).json(lot);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res
      .status(400)
      .json({ error: error.message || "Failed to update raw material lot" });
  }
};

export const deleteRawMaterialLot = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await producerService.deleteRawMaterialLot(req.entity.id, id);
    res.status(200).json({ message: "Raw material lot deleted successfully" });
  } catch (error: any) {
    res
      .status(400)
      .json({ error: error.message || "Failed to delete raw material lot" });
  }
};

export const createProduct = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const validatedData = createProductSchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    // Convert string dates to Date objects
    const data = {
      ...validatedData,
      manufacturingDate: new Date(validatedData.manufacturingDate),
      expiryDate: new Date(validatedData.expiryDate),
      bestBeforeDate: validatedData.bestBeforeDate
        ? new Date(validatedData.bestBeforeDate)
        : undefined,
    };

    const product = await producerService.createProducerProduct(
      req.entity.id,
      data,
    );
    res.status(201).json(product);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res
      .status(400)
      .json({ error: error.message || "Failed to create product" });
  }
};

export const listProducts = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const products = await producerService.listProducerProducts(
      req.entity.id,
      status,
    );
    res.status(200).json(products);
  } catch (error: any) {
    res.status(400).json({ error: error.message || "Failed to list products" });
  }
};
