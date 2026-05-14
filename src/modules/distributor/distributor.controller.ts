import { Request, Response } from "express";
import { distributorService } from "./distributor.service";
import * as distributorShipment from "./distributorShipment.service";
import { AuthenticatedRequest } from "../../middleware/auth";

export class DistributorController {
  async register(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ error: "Email and password are required" });
        return;
      }

      const distributor = await distributorService.register({
        email,
        password,
      });
      res.status(201).json(distributor);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ error: "Email and password are required" });
        return;
      }

      const result = await distributorService.login({ email, password });
      res.json(result);
    } catch (error: any) {
      res.status(401).json({ error: error.message });
    }
  }

  async refresh(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        res.status(400).json({ error: "Refresh token is required" });
        return;
      }

      const result = await distributorService.refreshToken(refreshToken);
      res.json(result);
    } catch (error: any) {
      res.status(401).json({ error: error.message });
    }
  }

  async logout(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        res.status(400).json({ error: "Refresh token is required" });
        return;
      }

      const result = await distributorService.logout(refreshToken);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const distributor = await distributorService.getMe(req.entity.id);
      res.json(distributor);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async updatePassword(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        res
          .status(400)
          .json({ error: "Current password and new password are required" });
        return;
      }

      if (newPassword.length < 6) {
        res
          .status(400)
          .json({ error: "New password must be at least 6 characters" });
        return;
      }

      const result = await distributorService.updatePassword(req.entity.id, {
        currentPassword,
        newPassword,
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async createProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const profile = await distributorService.createProfile(
        req.entity.id,
        req.body,
      );
      res.status(201).json(profile);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const profile = await distributorService.updateProfile(
        req.entity.id,
        req.body,
      );
      res.json(profile);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const profile = await distributorService.getProfile(req.entity.id);
      res.json(profile);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async createWarehouse(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const warehouse = await distributorService.createWarehouse(
        req.entity.id,
        req.body,
      );
      res.status(201).json(warehouse);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async updateWarehouse(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid warehouse ID" });
        return;
      }
      const warehouse = await distributorService.updateWarehouse(
        req.entity.id,
        id,
        req.body,
      );
      res.json(warehouse);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async deleteWarehouse(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid warehouse ID" });
        return;
      }
      const result = await distributorService.deleteWarehouse(
        req.entity.id,
        id,
      );
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async getWarehouses(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const warehouses = await distributorService.getWarehouses(req.entity.id);
      res.json(warehouses);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async getWarehouse(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid warehouse ID" });
        return;
      }
      const warehouse = await distributorService.getWarehouse(
        req.entity.id,
        id,
      );
      res.json(warehouse);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async logStorageCondition(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid warehouse ID" });
        return;
      }
      const condition = await distributorService.logStorageCondition(
        req.entity.id,
        id,
        req.body,
      );
      res.status(201).json(condition);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async getStorageConditions(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid warehouse ID" });
        return;
      }
      const { productId } = req.query;

      const conditions = await distributorService.getStorageConditions(
        req.entity.id,
        id,
        productId as string | undefined,
      );
      res.json(conditions);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async createVehicle(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const v = await distributorShipment.createVehicle(req.entity.id, req.body);
      res.status(201).json(v);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async listVehicles(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const list = await distributorShipment.listVehicles(req.entity.id);
      res.json(list);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async createShipment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const sh = await distributorShipment.createDistributorToRetailerShipment(
        req.entity.id,
        req.body,
      );
      res.status(201).json(sh);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async listShipments(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const list = await distributorShipment.listDistributorShipments(
        req.entity.id,
      );
      res.json(list);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async dispatchShipment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const { id } = req.params;
      const sh = await distributorShipment.dispatchShipmentBySender(
        "DISTRIBUTOR",
        req.entity.id,
        id as string,
      );
      res.json(sh);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async receiveShipment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const { id } = req.params;
      const sh = await distributorShipment.confirmShipmentReceipt(
        "DISTRIBUTOR",
        req.entity.id,
        id as string,
      );
      res.json(sh);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
}

export const distributorController = new DistributorController();
