import type { Request, Response } from 'express';
import { getAuthenticatedUser } from '../middlewares/auth.ts';
import { sanitizeUser } from '../repositories/types.ts';
import { authService } from '../services/authService.ts';

export const authController = {
  async register(req: Request, res: Response) {
    const result = await authService.register(req.body);
    res.status(201).json(result);
  },

  async login(req: Request, res: Response) {
    const result = await authService.login(req.body);
    res.json(result);
  },

  me(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    res.json({ user: sanitizeUser(user) });
  },

  async recover(req: Request, res: Response) {
    const result = await authService.requestRecovery(req.body.email);
    res.json(result);
  },

  async resetPassword(req: Request, res: Response) {
    const result = await authService.resetPassword(req.body);
    res.json(result);
  },
};
