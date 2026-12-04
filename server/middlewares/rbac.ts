import type { NextFunction, Request, Response } from 'express';
import type { AuditEvent, UserRole } from '../../src/types.ts';
import { getRepository } from '../config/database.ts';
import { ERROR_CODES } from '../constants/domain.ts';
import type { StoredUser } from '../repositories/types.ts';
import { nowLabel } from '../utils/time.ts';
import { getAuthenticatedUser } from './auth.ts';
import { AppError } from './errorHandler.ts';

export function recordSecurityDenial(
  actor: StoredUser,
  action: string,
  targetType: AuditEvent['targetType'],
  targetId: string,
  reason: string
): void {
  const event: AuditEvent = {
    id: `aud_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    actor: `${actor.name} (${actor.role})`,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    targetName: targetId,
    reason,
    timestamp: nowLabel(),
  };

  getRepository()
    .then((repo) => repo.appendAuditEvent(event))
    .catch(() => undefined);
}

export function requireRoles(
  allowedRoles: UserRole[],
  options?: {
    message?: string;
    action?: string;
    targetType?: AuditEvent['targetType'];
  }
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = getAuthenticatedUser(req);
    if (!allowedRoles.includes(user.role)) {
      recordSecurityDenial(
        user,
        options?.action || `unauthorized access to ${req.originalUrl}`,
        options?.targetType || 'auth',
        req.params?.id || req.originalUrl,
        `Role violation (${user.role})`
      );
      next(
        new AppError(
          403,
          options?.message || 'You do not have permission to perform this action.',
          ERROR_CODES.FORBIDDEN
        )
      );
      return;
    }
    next();
  };
}
