import type { Request, Response } from 'express';
import type { FulfillmentMethod, OrderType } from '../../src/types.ts';
import { getRepository } from '../config/database.ts';
import { FULFILLMENT_METHODS, ORDER_TYPES } from '../constants/domain.ts';
import { getAuthenticatedUser } from '../middlewares/auth.ts';
import { marketplaceService } from '../services/marketplaceService.ts';
import { parsePagination } from '../validators/schemas.ts';

export const marketplaceController = {
  async health(_req: Request, res: Response) {
    const repo = await getRepository();
    res.json({
      ok: true,
      service: 'smartstock-api',
      database: repo.mode,
      timestamp: new Date().toISOString(),
    });
  },

  async search(req: Request, res: Response) {
    const { page, limit } = parsePagination(req.query as Record<string, unknown>);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : undefined;
    const rawOrderType = typeof req.query.orderType === 'string' ? req.query.orderType : undefined;
    const orderType = rawOrderType && ORDER_TYPES.includes(rawOrderType as OrderType)
      ? (rawOrderType as OrderType)
      : undefined;
    const rawFulfillment =
      typeof req.query.fulfillment === 'string' ? req.query.fulfillment : undefined;
    const fulfillment = rawFulfillment && FULFILLMENT_METHODS.includes(rawFulfillment as FulfillmentMethod)
      ? (rawFulfillment as FulfillmentMethod)
      : undefined;
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort : undefined;
    const sort =
      rawSort === 'distance' || rawSort === 'price_asc' || rawSort === 'price_desc'
        ? rawSort
        : undefined;

    const result = await marketplaceService.searchMarketplace({
      q,
      category,
      orderType,
      fulfillment,
      sort,
      page,
      limit,
    });
    res.json(result);
  },

  async bootstrap(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const payload = await marketplaceService.getBootstrap(user);
    res.json(payload);
  },

  async markNotificationsRead(req: Request, res: Response) {
    const user = getAuthenticatedUser(req);
    const result = await marketplaceService.markNotificationsRead(user);
    res.json(result);
  },
};
