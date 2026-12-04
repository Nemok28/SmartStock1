import { Router } from 'express';
import { orderController } from '../controllers/orderController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { asyncHandler } from '../middlewares/errorHandler.ts';
import { validateBody } from '../middlewares/validate.ts';
import {
  validateCancelOrder,
  validateCreateEnquiry,
  validateCreateOrder,
  validateCreateSupportCase,
} from '../validators/schemas.ts';

export const orderRouter = Router();

orderRouter.get('/orders', authenticate, asyncHandler(orderController.listOrders));
orderRouter.post('/orders', authenticate, validateBody(validateCreateOrder), asyncHandler(orderController.createOrder));
orderRouter.post('/orders/:id/approve-change', authenticate, asyncHandler(orderController.approveChange));
orderRouter.post(
  '/orders/:id/cancel',
  authenticate,
  validateBody(validateCancelOrder),
  asyncHandler(orderController.cancelOrder)
);
orderRouter.post(
  '/enquiries',
  authenticate,
  validateBody(validateCreateEnquiry),
  asyncHandler(orderController.createEnquiry)
);
orderRouter.post(
  '/support-cases',
  authenticate,
  validateBody(validateCreateSupportCase),
  asyncHandler(orderController.createSupportCase)
);
