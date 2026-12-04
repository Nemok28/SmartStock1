import { Router } from 'express';
import { authController } from '../controllers/authController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { asyncHandler } from '../middlewares/errorHandler.ts';
import { createRateLimiter } from '../middlewares/rateLimit.ts';
import { validateBody } from '../middlewares/validate.ts';
import {
  validateLogin,
  validateRecover,
  validateRegister,
  validateResetPassword,
} from '../validators/schemas.ts';

export const authRouter = Router();

const authLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  keyPrefix: 'auth',
});

authRouter.post('/register', authLimiter, validateBody(validateRegister), asyncHandler(authController.register));
authRouter.post('/login', authLimiter, validateBody(validateLogin), asyncHandler(authController.login));
authRouter.get('/me', authenticate, asyncHandler(authController.me));
authRouter.post('/recover', authLimiter, validateBody(validateRecover), asyncHandler(authController.recover));
authRouter.post(
  '/reset-password',
  authLimiter,
  validateBody(validateResetPassword),
  asyncHandler(authController.resetPassword)
);
