import type { Request, Response } from 'express';
import { getAuthenticatedUser } from '../middlewares/auth.ts';
import { orderService } from '../services/orderService.ts';
import { parsePagination } from '../validators/schemas.ts';

export const orderController = {
  async listOrders(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const { page, limit } = parsePagination(req.query as Record<string, unknown>);
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : undefined;
    const dueDateKey =
      typeof req.query.dueDateKey === 'string' ? req.query.dueDateKey.trim() : undefined;
    const result = await orderService.listOrders(user, { status, dueDateKey, page, limit });
    res.json(result);
  },

  async createOrder(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const result = await orderService.createOrder(user, req.body);
    res.status(result.deduplicated ? 200 : 201).json(result);
  },

  async approveChange(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const order = await orderService.approveOrderChange(user, req.params.id);
    res.json({ order });
  },

  async cancelOrder(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const order = await orderService.cancelOrder(user, req.params.id, req.body?.reason);
    res.json({ order });
  },

  async createEnquiry(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const enquiry = await orderService.createEnquiry(user, req.body);
    res.status(201).json({ enquiry });
  },

  async createSupportCase(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const supportCase = await orderService.createSupportCase(user, req.body);
    res.status(201).json({ supportCase });
  },
};
