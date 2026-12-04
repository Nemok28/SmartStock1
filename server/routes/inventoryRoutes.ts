import { Router } from 'express';
import { inventoryController } from '../controllers/inventoryController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { asyncHandler } from '../middlewares/errorHandler.ts';
import { requireRoles } from '../middlewares/rbac.ts';
import { validateBody } from '../middlewares/validate.ts';
import { validateCreateInventoryItem, validateRecordMovement } from '../validators/schemas.ts';

export const inventoryRouter = Router();

inventoryRouter.post(
  '/business/inventory',
  authenticate,
  requireRoles(['business_owner', 'business_staff', 'admin'], {
    message: 'Forbidden',
    action: 'unauthorized inventory creation',
    targetType: 'inventory',
  }),
  validateBody(validateCreateInventoryItem),
  asyncHandler(inventoryController.createItem)
);

inventoryRouter.post(
  '/business/inventory/:id/movement',
  authenticate,
  requireRoles(['business_owner', 'business_staff', 'admin'], {
    message: 'Forbidden',
    action: 'unauthorized stock movement',
    targetType: 'inventory',
  }),
  validateBody(validateRecordMovement),
  asyncHandler(inventoryController.recordMovement)
);
