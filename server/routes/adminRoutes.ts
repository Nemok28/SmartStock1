import { Router } from 'express';
import { adminController } from '../controllers/adminController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { asyncHandler } from '../middlewares/errorHandler.ts';
import { requireRoles } from '../middlewares/rbac.ts';
import { validateBody } from '../middlewares/validate.ts';
import { validateBusinessDecision, validateResolveSupportCase } from '../validators/schemas.ts';

export const adminRouter = Router();

adminRouter.post(
  '/admin/businesses/:id/decision',
  authenticate,
  requireRoles(['admin'], {
    message: 'Platform admin permission required.',
    action: 'non-admin business verification attempt',
    targetType: 'business',
  }),
  validateBody(validateBusinessDecision),
  asyncHandler(adminController.decideBusiness)
);

adminRouter.post(
  '/admin/support-cases/:id/resolve',
  authenticate,
  requireRoles(['admin'], {
    message: 'Platform admin permission required.',
    action: 'non-admin refund/case resolution attempt',
    targetType: 'case',
  }),
  validateBody(validateResolveSupportCase),
  asyncHandler(adminController.resolveSupportCase)
);
