import type { Request, Response } from 'express';
import { getAuthenticatedUser } from '../middlewares/auth.ts';
import { adminService } from '../services/adminService.ts';

export const adminController = {
  async decideBusiness(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const business = await adminService.decideBusiness(user, req.params.id, req.body);
    res.json({ business });
  },

  async resolveSupportCase(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const result = await adminService.resolveSupportCase(user, req.params.id, req.body);
    res.json(result);
  },
};
