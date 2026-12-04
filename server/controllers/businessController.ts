import type { Request, Response } from 'express';
import { getAuthenticatedUser } from '../middlewares/auth.ts';
import { businessService } from '../services/businessService.ts';

export const businessController = {
  async submitApplication(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const business = await businessService.submitApplication(user, req.body);
    res.status(201).json({ business });
  },

  async updateProfile(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const business = await businessService.updateProfile(user, req.body);
    res.json({ business });
  },

  async transitionOrder(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const order = await businessService.transitionOrder(user, req.params.id, req.body);
    res.json({ order });
  },

  async createProduct(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const product = await businessService.createProduct(user, req.body);
    res.status(201).json({ product });
  },

  async updateProduct(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const product = await businessService.updateProduct(user, req.params.id, req.body);
    res.json({ product });
  },

  async updateEnquiry(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const result = await businessService.updateEnquiry(user, req.params.id, req.body);
    res.json(result);
  },

  async getReports(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const report = await businessService.getReports(user);
    res.json(report);
  },
};
