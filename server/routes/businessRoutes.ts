import { Router } from 'express';
import { businessController } from '../controllers/businessController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { asyncHandler } from '../middlewares/errorHandler.ts';
import { requireRoles } from '../middlewares/rbac.ts';
import { validateBody } from '../middlewares/validate.ts';
import {
  validateBusinessApplication,
  validateBusinessProfileUpdate,
  validateCreateProduct,
  validateEnquiryUpdate,
  validateTransitionOrder,
  validateUpdateProduct,
} from '../validators/schemas.ts';

export const businessRouter = Router();

businessRouter.post(
  '/business-applications',
  authenticate,
  validateBody(validateBusinessApplication),
  asyncHandler(businessController.submitApplication)
);

businessRouter.patch(
  '/business/profile',
  authenticate,
  requireRoles(['business_owner', 'admin'], {
    message: 'Only business owners can update business profile settings.',
    action: 'unauthorized business profile update',
    targetType: 'business',
  }),
  validateBody(validateBusinessProfileUpdate),
  asyncHandler(businessController.updateProfile)
);

businessRouter.post(
  '/business/orders/:id/transition',
  authenticate,
  requireRoles(['business_owner', 'business_staff', 'admin'], {
    message: 'Only authorized business members can update order states.',
    action: 'unauthorized business order transition',
    targetType: 'order',
  }),
  validateBody(validateTransitionOrder),
  asyncHandler(businessController.transitionOrder)
);

businessRouter.post(
  '/business/products',
  authenticate,
  requireRoles(['business_owner', 'admin'], {
    message: 'Only business owners can create or edit product catalogue.',
    action: 'staff attempted product creation',
    targetType: 'product',
  }),
  validateBody(validateCreateProduct),
  asyncHandler(businessController.createProduct)
);

businessRouter.patch(
  '/business/products/:id',
  authenticate,
  requireRoles(['business_owner', 'admin'], {
    message: 'Only business owners can modify product settings.',
    action: 'unauthorized product edit',
    targetType: 'product',
  }),
  validateBody(validateUpdateProduct),
  asyncHandler(businessController.updateProduct)
);

businessRouter.patch(
  '/business/enquiries/:id',
  authenticate,
  requireRoles(['business_owner', 'business_staff', 'admin'], {
    message: 'Only authorized business members can update enquiries.',
    action: 'unauthorized enquiry update',
    targetType: 'order',
  }),
  validateBody(validateEnquiryUpdate),
  asyncHandler(businessController.updateEnquiry)
);

businessRouter.get(
  '/business/reports',
  authenticate,
  requireRoles(['business_owner', 'admin'], {
    message: 'Only business owners or admins can view sales and wastage reports.',
    action: 'unauthorized business report access',
    targetType: 'business',
  }),
  asyncHandler(businessController.getReports)
);
