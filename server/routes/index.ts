import { Router } from 'express';
import { adminRouter } from './adminRoutes.ts';
import { authRouter } from './authRoutes.ts';
import { businessRouter } from './businessRoutes.ts';
import { inventoryRouter } from './inventoryRoutes.ts';
import { marketplaceRouter } from './marketplaceRoutes.ts';
import { orderRouter } from './orderRoutes.ts';

export function createApiRouter(): Router {
  const router = Router();
  router.use('/auth', authRouter);
  router.use(marketplaceRouter);
  router.use(orderRouter);
  router.use(businessRouter);
  router.use(inventoryRouter);
  router.use(adminRouter);
  return router;
}
