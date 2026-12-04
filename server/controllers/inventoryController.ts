import type { Request, Response } from 'express';
import { getAuthenticatedUser } from '../middlewares/auth.ts';
import { inventoryService } from '../services/inventoryService.ts';

export const inventoryController = {
  async createItem(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const item = await inventoryService.createItem(user, req.body);
    res.status(201).json({ item });
  },

  async recordMovement(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const result = await inventoryService.recordMovement(user, req.params.id, req.body);
    res.json(result);
  },
};
