import { Router } from 'express';
import { marketplaceController } from '../controllers/marketplaceController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { asyncHandler } from '../middlewares/errorHandler.ts';

export const marketplaceRouter = Router();

marketplaceRouter.get('/health', asyncHandler(marketplaceController.health));
marketplaceRouter.get('/marketplace', asyncHandler(marketplaceController.search));
marketplaceRouter.get('/bootstrap', authenticate, asyncHandler(marketplaceController.bootstrap));
marketplaceRouter.post(
  '/notifications/read',
  authenticate,
  asyncHandler(marketplaceController.markNotificationsRead)
);
