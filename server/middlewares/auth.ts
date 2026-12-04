import type { NextFunction, Request, Response } from 'express';
import { getRepository } from '../config/database.ts';
import { getEnvConfig } from '../config/env.ts';
import { ERROR_CODES } from '../constants/domain.ts';
import type { StoredUser } from '../repositories/types.ts';
import { verifyJwt } from '../utils/crypto.ts';
import { AppError, asyncHandler } from './errorHandler.ts';

declare global {
  namespace Express {
    interface Request {
      user?: StoredUser;
      requestId?: string;
    }
  }
}

export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const { demoAuthMode, jwtSecret } = getEnvConfig();
  const repo = await getRepository();
  const db = await repo.readSnapshot();

  const authHeader = req.header('authorization');
  if (authHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) {
      throw new AppError(401, 'Invalid authorization header format.', ERROR_CODES.UNAUTHORIZED);
    }
    const payload = verifyJwt(match[1], jwtSecret);
    if (!payload) {
      throw new AppError(401, 'Invalid or expired authentication token.', ERROR_CODES.UNAUTHORIZED);
    }
    const user = db.users.find((u) => u.id === payload.sub);
    if (!user) {
      throw new AppError(401, 'Authenticated user no longer exists.', ERROR_CODES.UNAUTHORIZED);
    }
    if (user.status === 'suspended') {
      throw new AppError(403, 'Account is suspended.', ERROR_CODES.FORBIDDEN);
    }
    req.user = user;
    next();
    return;
  }

  if (!demoAuthMode) {
    throw new AppError(401, 'Authentication required.', ERROR_CODES.UNAUTHORIZED);
  }

  const demoUserId = req.header('x-user-id')?.trim();
  if (demoUserId) {
    const demoUser = db.users.find((u) => u.id === demoUserId);
    if (!demoUser) {
      throw new AppError(401, 'Unknown demo user session.', ERROR_CODES.UNAUTHORIZED);
    }
    if (demoUser.status === 'suspended') {
      throw new AppError(403, 'Account is suspended.', ERROR_CODES.FORBIDDEN);
    }
    req.user = demoUser;
    next();
    return;
  }

  const fallbackUser = db.users.find((u) => u.id === 'usr_cust_1') || db.users[0];
  if (!fallbackUser) {
    throw new AppError(401, 'No active user session available.', ERROR_CODES.UNAUTHORIZED);
  }
  req.user = fallbackUser;
  next();
});

export function getAuthenticatedUser(req: Request): StoredUser {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', ERROR_CODES.UNAUTHORIZED);
  }
  return req.user;
}
