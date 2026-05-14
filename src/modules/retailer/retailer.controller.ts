import { Request, Response } from "express";
import { retailerService } from "./retailer.service";
import * as retailerSupply from "./retailerSupply.service";
import { AuthenticatedRequest } from "../../middleware/auth";

export class RetailerController {
  async register(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ error: "Email and password are required" });
        return;
      }

      const retailer = await retailerService.register({ email, password });
      res.status(201).json(retailer);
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

      const result = await retailerService.login({ email, password });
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

      const result = await retailerService.refreshToken(refreshToken);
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

      const result = await retailerService.logout(refreshToken);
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

      const retailer = await retailerService.getMe(req.entity.id);
      res.json(retailer);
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

      const result = await retailerService.updatePassword(req.entity.id, {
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

      const profile = await retailerService.createProfile(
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

      const profile = await retailerService.updateProfile(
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

      const profile = await retailerService.getProfile(req.entity.id);
      res.json(profile);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async createStore(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const store = await retailerService.createStore(req.entity.id, req.body);
      res.status(201).json(store);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async updateStore(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid store ID" });
        return;
      }
      const store = await retailerService.updateStore(
        req.entity.id,
        id,
        req.body,
      );
      res.json(store);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async deleteStore(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid store ID" });
        return;
      }
      const result = await retailerService.deleteStore(req.entity.id, id);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async getStores(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const stores = await retailerService.getStores(req.entity.id);
      res.json(stores);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async getStore(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid store ID" });
        return;
      }
      const store = await retailerService.getStore(req.entity.id, id);
      res.json(store);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async receiveReceipt(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const { shipmentId } = req.body;
      if (!shipmentId || typeof shipmentId !== "string") {
        res.status(400).json({ error: "shipmentId is required" });
        return;
      }
      const sh = await retailerSupply.receiveRetailerInbound(
        req.entity.id,
        shipmentId,
      );
      res.json(sh);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async shelfStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.entity) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }
      const { id } = req.params;
      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Invalid store ID" });
        return;
      }
      const result = await retailerSupply.shelfStockAtStore(
        req.entity.id,
        id,
        req.body,
      );
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
}

export const retailerController = new RetailerController();
