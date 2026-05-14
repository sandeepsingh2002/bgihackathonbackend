import { Request, Response } from "express";
import { z } from "zod";
import { manufacturerService } from "./manufacturer.service";
import * as manufacturerSupply from "./manufacturerSupply.service";
import * as distributorShipment from "../distributor/distributorShipment.service";
import { AuthenticatedRequest } from "../../middleware/auth";

const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
});

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

const logoutSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
});

const createProfileSchema = z.object({
  businessName: z.string().min(1, "Business name is required"),
  manufacturerType: z.enum([
    "FOOD_PROCESSING",
    "PACKAGING",
    "PHARMACEUTICALS",
    "ELECTRONICS",
    "TEXTILE",
    "OTHER",
  ]),
  registrationNo: z.string().optional(),
  gstNumber: z.string().optional(),
  fssaiLicenseNo: z.string().optional(),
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
  website: z.string().url("Invalid URL").optional().or(z.literal("")),
  businessLicenseUrl: z
    .string()
    .url("Invalid URL")
    .optional()
    .or(z.literal("")),
  certificationUrls: z.array(z.string().url()).optional(),
  facilityPhotosUrls: z.array(z.string().url()).optional(),
  productCategories: z.array(z.string()).optional(),
  certifications: z.array(z.string()).optional(),
  annualCapacity: z.string().optional(),
});

const updateProfileSchema = z.object({
  businessName: z.string().min(1).optional(),
  manufacturerType: z
    .enum([
      "FOOD_PROCESSING",
      "PACKAGING",
      "PHARMACEUTICALS",
      "ELECTRONICS",
      "TEXTILE",
      "OTHER",
    ])
    .optional(),
  registrationNo: z.string().optional(),
  gstNumber: z.string().optional(),
  fssaiLicenseNo: z.string().optional(),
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
  website: z.string().url("Invalid URL").optional().or(z.literal("")),
  businessLicenseUrl: z
    .string()
    .url("Invalid URL")
    .optional()
    .or(z.literal("")),
  certificationUrls: z.array(z.string().url()).optional(),
  facilityPhotosUrls: z.array(z.string().url()).optional(),
  productCategories: z.array(z.string()).optional(),
  certifications: z.array(z.string()).optional(),
  annualCapacity: z.string().optional(),
});

const manufacturerReceiptSchema = z.object({
  items: z
    .array(z.object({ rawMaterialLotId: z.string().uuid() }))
    .min(1, "At least one lot is required"),
});

const productionBatchCreateSchema = z.object({
  batchNumber: z.string().min(1),
  productName: z.string().min(1),
  productCategory: z.string().min(1),
  quantityProduced: z.number().positive(),
  unit: z.string().min(1),
  manufacturingDate: z.string().datetime().or(z.date()),
  expiryDate: z.string().datetime().optional().or(z.date()).optional(),
  inputs: z
    .array(
      z.object({
        rawMaterialLotId: z.string().uuid(),
        quantityUsed: z.number().positive(),
      }),
    )
    .min(1),
});

const manufacturerShipmentCreateSchema = z.object({
  distributorId: z.string().uuid(),
  vehicleId: z.string().uuid().optional().nullable(),
  items: z
    .array(
      z.object({
        traceId: z.string().min(3),
        itemType: z.string().min(1),
        quantity: z.number().positive(),
      }),
    )
    .min(1),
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
  manufacturingDate: z.string().datetime("Invalid manufacturing date"),
  expiryDate: z.string().datetime("Invalid expiry date"),
  bestBeforeDate: z.string().datetime("Invalid best before date").optional(),
  weight: z.number().positive("Weight must be positive").optional(),
  dimensions: z.string().optional(),
  packagingType: z.string().optional(),
  fssaiApprovalNo: z.string().optional(),
  countryOfOrigin: z.string().optional(),
  hsnCode: z.string().optional(),
  barcodeValue: z.string().optional(),
});

const updateProductSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  category: z.string().min(1).optional(),
  subCategory: z.string().optional(),
  brand: z.string().optional(),
  skuCode: z.string().optional(),
  weight: z.number().positive().optional(),
  dimensions: z.string().optional(),
  packagingType: z.string().optional(),
  fssaiApprovalNo: z.string().optional(),
  countryOfOrigin: z.string().optional(),
  hsnCode: z.string().optional(),
});

const updateProductStatusSchema = z.object({
  status: z.enum(["DRAFT", "ACTIVE", "RECALLED", "EXPIRED", "SOLD"]),
});

const listProductsQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val: string | undefined) => (val ? parseInt(val, 10) : 1)),
  limit: z
    .string()
    .optional()
    .transform((val: string | undefined) => (val ? parseInt(val, 10) : 10)),
  status: z.enum(["DRAFT", "ACTIVE", "RECALLED", "EXPIRED", "SOLD"]).optional(),
});

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const data = registerSchema.parse(req.body);
    const result = await manufacturerService.register(data);

    res.status(201).json({
      message: "Manufacturer registered successfully",
      data: result,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const data = loginSchema.parse(req.body);
    const result = await manufacturerService.login(data);

    res.status(200).json({
      message: "Login successful",
      data: result,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(401).json({ error: error.message });
  }
};

export const refreshToken = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const data = refreshTokenSchema.parse(req.body);
    const result = await manufacturerService.refreshToken(data.refreshToken);

    res.status(200).json({
      message: "Token refreshed successfully",
      data: result,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(401).json({ error: error.message });
  }
};

export const logout = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = logoutSchema.parse(req.body);
    const manufacturerId = req.entity!.id;
    const result = await manufacturerService.logout(
      manufacturerId,
      data.refreshToken,
    );

    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const getAccount = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const manufacturerId = req.entity!.id;
    const account = await manufacturerService.getAccount(manufacturerId);

    res.status(200).json({ data: account });
  } catch (error: any) {
    res.status(404).json({ error: error.message });
  }
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = changePasswordSchema.parse(req.body);
    const manufacturerId = req.entity!.id;
    const result = await manufacturerService.changePassword(
      manufacturerId,
      data.oldPassword,
      data.newPassword,
    );

    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const createProfile = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = createProfileSchema.parse(req.body);
    const manufacturerId = req.entity!.id;
    const profile = await manufacturerService.createProfile(
      manufacturerId,
      data,
    );

    res.status(201).json({
      message: "Profile created successfully",
      data: profile,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const getProfile = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const manufacturerId = req.entity!.id;
    const profile = await manufacturerService.getProfile(manufacturerId);

    res.status(200).json({ data: profile });
  } catch (error: any) {
    res.status(404).json({ error: error.message });
  }
};

export const updateProfile = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const manufacturerId = req.entity!.id;
    const profile = await manufacturerService.updateProfile(
      manufacturerId,
      data,
    );

    res.status(200).json({
      message: "Profile updated successfully",
      data: profile,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const createProduct = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = createProductSchema.parse(req.body);
    const manufacturerId = req.entity!.id;

    const productData = {
      ...data,
      manufacturingDate: new Date(data.manufacturingDate),
      expiryDate: new Date(data.expiryDate),
      bestBeforeDate: data.bestBeforeDate
        ? new Date(data.bestBeforeDate)
        : undefined,
    };

    const product = await manufacturerService.createProduct(
      manufacturerId,
      productData,
    );

    res.status(201).json({
      message: "Product created successfully",
      data: product,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const listProducts = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const query = listProductsQuerySchema.parse(req.query);
    const manufacturerId = req.entity!.id;

    const result = await manufacturerService.listProducts(
      manufacturerId,
      query.page,
      query.limit,
      query.status,
    );

    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const getProduct = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const manufacturerId = req.entity!.id;
    const productId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const product = await manufacturerService.getProduct(
      manufacturerId,
      productId,
    );

    res.status(200).json({ data: product });
  } catch (error: any) {
    res.status(404).json({ error: error.message });
  }
};

export const updateProduct = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = updateProductSchema.parse(req.body);
    const manufacturerId = req.entity!.id;
    const productId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const product = await manufacturerService.updateProduct(
      manufacturerId,
      productId,
      data,
    );

    res.status(200).json({
      message: "Product updated successfully",
      data: product,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const updateProductStatus = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const data = updateProductStatusSchema.parse(req.body);
    const manufacturerId = req.entity!.id;
    const productId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const product = await manufacturerService.updateProductStatus(
      manufacturerId,
      productId,
      data.status,
    );

    res.status(200).json({
      message: "Product status updated successfully",
      data: product,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const deleteProduct = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const manufacturerId = req.entity!.id;
    const productId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const result = await manufacturerService.deleteProduct(
      manufacturerId,
      productId,
    );

    res.status(200).json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getProductQRCode = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const manufacturerId = req.entity!.id;
    const productId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const result = await manufacturerService.getProductQRCode(
      manufacturerId,
      productId,
    );

    res.status(200).json({ data: result });
  } catch (error: any) {
    res.status(404).json({ error: error.message });
  }
};

export const getProductTimeline = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const manufacturerId = req.entity!.id;
    const productId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const events = await manufacturerService.getProductTimeline(
      manufacturerId,
      productId,
    );

    res.status(200).json({ data: events });
  } catch (error: any) {
    res.status(404).json({ error: error.message });
  }
};

export const receiveReceipts = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const body = manufacturerReceiptSchema.parse(req.body);
    const result = await manufacturerSupply.receiveManufacturerReceipts(
      req.entity!.id,
      body.items,
    );
    res.status(201).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const createProductionBatchHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const body = productionBatchCreateSchema.parse(req.body);
    const batch = await manufacturerSupply.createProductionBatch(req.entity!.id, {
      batchNumber: body.batchNumber,
      productName: body.productName,
      productCategory: body.productCategory,
      quantityProduced: body.quantityProduced,
      unit: body.unit,
      manufacturingDate: new Date(body.manufacturingDate as string),
      expiryDate: body.expiryDate ? new Date(body.expiryDate as string) : null,
      inputs: body.inputs,
    });
    res.status(201).json(batch);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const listProductionBatchesHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const rows = await manufacturerSupply.listProductionBatches(req.entity!.id);
    res.status(200).json(rows);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getProductionBatchDetail = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const batch = await manufacturerSupply.getProductionBatch(
      req.entity!.id,
      id,
    );
    res.status(200).json(batch);
  } catch (error: any) {
    res.status(404).json({ error: error.message });
  }
};

export const generateProductionBatchQrHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await manufacturerSupply.generateProductionBatchQr(
      req.entity!.id,
      id,
    );
    res.status(200).json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const createManufacturerShipmentHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const body = manufacturerShipmentCreateSchema.parse(req.body);
    const shipment = await distributorShipment.createManufacturerOutboundShipment(
      req.entity!.id,
      {
        distributorId: body.distributorId,
        vehicleId: body.vehicleId,
        items: body.items,
      },
    );
    res.status(201).json(shipment);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message });
  }
};

export const dispatchManufacturerShipmentHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const shipment = await distributorShipment.manufacturerDispatchShipment(
      req.entity!.id,
      id,
    );
    res.status(200).json(shipment);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};
