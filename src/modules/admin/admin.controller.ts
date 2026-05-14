import { Request, Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../../middleware/auth";
import * as adminService from "./admin.service";

// Validation Schemas
const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

const verifyEntitySchema = z.object({
  action: z.enum(["VERIFIED", "REJECTED"], {
    required_error: "Action must be either VERIFIED or REJECTED",
  }),
  reason: z.string().optional(),
});

const recallProductSchema = z.object({
  reason: z.string().min(1, "Recall reason is required"),
});

const listProducersQuerySchema = z.object({
  verificationStatus: z
    .enum(["PENDING", "VERIFIED", "REJECTED"])
    .optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

const listProductsQuerySchema = z.object({
  search: z.string().optional(),
  status: z
    .enum(["DRAFT", "ACTIVE", "RECALLED", "EXPIRED", "SOLD"])
    .optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

const listLogsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

// Controllers

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const validatedData = loginSchema.parse(req.body);
    const result = await adminService.loginAdmin(
      validatedData.email,
      validatedData.password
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

export const getAccount = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const admin = await adminService.getAdminAccount(req.entity.id);
    res.status(200).json(admin);
  } catch (error: any) {
    res.status(404).json({ error: error.message || "Admin not found" });
  }
};

// Producer Management

export const listProducers = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedQuery = listProducersQuerySchema.parse(req.query);
    const result = await adminService.listProducers(
      validatedQuery.verificationStatus,
      validatedQuery.page,
      validatedQuery.limit
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to list producers" });
  }
};

export const getProducerDetail = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const producer = await adminService.getProducerDetail(id);
    res.status(200).json(producer);
  } catch (error: any) {
    res.status(404).json({ error: error.message || "Producer not found" });
  }
};

export const verifyProducer = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedData = verifyEntitySchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const producer = await adminService.verifyProducer(
      id,
      req.entity.id,
      validatedData.action,
      validatedData.reason
    );
    res.status(200).json(producer);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to verify producer" });
  }
};

// Manufacturer Management

export const listManufacturers = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedQuery = listProducersQuerySchema.parse(req.query);
    const result = await adminService.listManufacturers(
      validatedQuery.verificationStatus,
      validatedQuery.page,
      validatedQuery.limit
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to list manufacturers" });
  }
};

export const getManufacturerDetail = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const manufacturer = await adminService.getManufacturerDetail(id);
    res.status(200).json(manufacturer);
  } catch (error: any) {
    res.status(404).json({ error: error.message || "Manufacturer not found" });
  }
};

export const verifyManufacturer = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedData = verifyEntitySchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const manufacturer = await adminService.verifyManufacturer(
      id,
      req.entity.id,
      validatedData.action,
      validatedData.reason
    );
    res.status(200).json(manufacturer);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to verify manufacturer" });
  }
};

// Distributor Management

export const listDistributors = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedQuery = listProducersQuerySchema.parse(req.query);
    const result = await adminService.listDistributors(
      validatedQuery.verificationStatus,
      validatedQuery.page,
      validatedQuery.limit
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to list distributors" });
  }
};

export const getDistributorDetail = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const distributor = await adminService.getDistributorDetail(id);
    res.status(200).json(distributor);
  } catch (error: any) {
    res.status(404).json({ error: error.message || "Distributor not found" });
  }
};

export const verifyDistributor = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedData = verifyEntitySchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const distributor = await adminService.verifyDistributor(
      id,
      req.entity.id,
      validatedData.action,
      validatedData.reason
    );
    res.status(200).json(distributor);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to verify distributor" });
  }
};

// Retailer Management

export const listRetailers = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedQuery = listProducersQuerySchema.parse(req.query);
    const result = await adminService.listRetailers(
      validatedQuery.verificationStatus,
      validatedQuery.page,
      validatedQuery.limit
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to list retailers" });
  }
};

export const getRetailerDetail = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const retailer = await adminService.getRetailerDetail(id);
    res.status(200).json(retailer);
  } catch (error: any) {
    res.status(404).json({ error: error.message || "Retailer not found" });
  }
};

export const verifyRetailer = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedData = verifyEntitySchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const retailer = await adminService.verifyRetailer(
      id,
      req.entity.id,
      validatedData.action,
      validatedData.reason
    );
    res.status(200).json(retailer);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to verify retailer" });
  }
};

// Product Management

export const listProducts = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedQuery = listProductsQuerySchema.parse(req.query);
    const result = await adminService.listProducts(
      validatedQuery.search,
      validatedQuery.status,
      validatedQuery.page,
      validatedQuery.limit
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to list products" });
  }
};

export const recallProduct = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedData = recallProductSchema.parse(req.body);
    if (!req.entity) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const product = await adminService.recallProduct(
      id,
      req.entity.id,
      validatedData.reason
    );
    res.status(200).json(product);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to recall product" });
  }
};

// Logs and Events

export const getScanLogs = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedQuery = listLogsQuerySchema.parse(req.query);
    const result = await adminService.getScanLogs(
      validatedQuery.page,
      validatedQuery.limit
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to get scan logs" });
  }
};

export const getBatchEvents = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const validatedQuery = listLogsQuerySchema.parse(req.query);
    const result = await adminService.getBatchEvents(
      validatedQuery.page,
      validatedQuery.limit
    );
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res
        .status(400)
        .json({ error: "Validation error", details: error.errors });
      return;
    }
    res.status(400).json({ error: error.message || "Failed to get batch events" });
  }
};

// Dashboard

export const getDashboard = async (
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const stats = await adminService.getDashboardStats();
    res.status(200).json(stats);
  } catch (error: any) {
    res.status(400).json({ error: error.message || "Failed to get dashboard stats" });
  }
};
