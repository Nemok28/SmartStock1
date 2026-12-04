import { getRepository } from '../config/database.ts';
import { getEnvConfig } from '../config/env.ts';
import { ERROR_CODES } from '../constants/domain.ts';
import { AppError } from '../middlewares/errorHandler.ts';
import { sanitizeUser, type StoredUser } from '../repositories/types.ts';
import {
  generateRandomToken,
  hashPassword,
  hashToken,
  signJwt,
  verifyPassword,
} from '../utils/crypto.ts';
import { nowLabel } from '../utils/time.ts';

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const authService = {
  async register(input: {
    name: string;
    email: string;
    password: string;
    role: 'customer' | 'business_owner';
  }) {
    const repo = await getRepository();
    const { jwtSecret, jwtExpiresInSeconds } = getEnvConfig();

    const created = await repo.withTransaction((db) => {
      const exists = db.users.some((u) => u.email.toLowerCase() === input.email);
      if (exists) {
        throw new AppError(409, 'An account with this email already exists.', ERROR_CODES.CONFLICT);
      }

      const newUser: StoredUser = {
        id: `usr_${Date.now()}`,
        name: input.name,
        initials: makeInitials(input.name),
        email: input.email,
        role: input.role,
        passwordHash: hashPassword(input.password),
        status: 'active',
      };

      db.users.push(newUser);
      db.auditEvents.unshift({
        id: `aud_${Date.now()}`,
        actor: `${newUser.name} (${newUser.role})`,
        actorRole: newUser.role,
        action: 'registered account',
        targetType: 'auth',
        targetId: newUser.id,
        targetName: newUser.email,
        reason: 'User registration',
        timestamp: nowLabel(),
      });

      return newUser;
    });

    const token = signJwt(
      { sub: created.id, role: created.role, businessId: created.businessId },
      jwtSecret,
      jwtExpiresInSeconds
    );
    return { token, user: sanitizeUser(created) };
  },

  async login(input: { email: string; password: string }) {
    const repo = await getRepository();
    const { jwtSecret, jwtExpiresInSeconds } = getEnvConfig();
    const db = await repo.readSnapshot();

    const user = db.users.find((u) => u.email.toLowerCase() === input.email);
    if (!user || !user.passwordHash || !verifyPassword(input.password, user.passwordHash)) {
      await repo.appendAuditEvent({
        id: `aud_${Date.now()}`,
        actor: input.email,
        actorRole: 'anonymous',
        action: 'failed login attempt',
        targetType: 'auth',
        targetId: user?.id || 'unknown',
        targetName: input.email,
        reason: 'Invalid credentials',
        timestamp: nowLabel(),
      });
      throw new AppError(401, 'Invalid email or password.', ERROR_CODES.UNAUTHORIZED);
    }

    if (user.status === 'suspended') {
      throw new AppError(403, 'Account is suspended.', ERROR_CODES.FORBIDDEN);
    }

    const token = signJwt(
      { sub: user.id, role: user.role, businessId: user.businessId },
      jwtSecret,
      jwtExpiresInSeconds
    );
    return { token, user: sanitizeUser(user) };
  },

  async requestRecovery(email: string) {
    const repo = await getRepository();
    const { isProduction, demoAuthMode } = getEnvConfig();
    const rawToken = generateRandomToken();

    await repo.withTransaction((db) => {
      const user = db.users.find((u) => u.email.toLowerCase() === email);
      if (!user) return;
      user.resetTokenHash = hashToken(rawToken);
      user.resetTokenExpiresAt = Date.now() + 15 * 60 * 1000;
    });

    return {
      success: true,
      message: 'If an account exists, recovery instructions have been issued.',
      ...(!isProduction || demoAuthMode ? { resetToken: rawToken } : {}),
    };
  },

  async resetPassword(input: { token: string; newPassword: string }) {
    const repo = await getRepository();
    const tokenHash = hashToken(input.token);

    await repo.withTransaction((db) => {
      const user = db.users.find(
        (u) =>
          u.resetTokenHash === tokenHash &&
          typeof u.resetTokenExpiresAt === 'number' &&
          u.resetTokenExpiresAt > Date.now()
      );
      if (!user) {
        throw new AppError(400, 'Invalid or expired recovery token.', ERROR_CODES.VALIDATION_ERROR);
      }

      user.passwordHash = hashPassword(input.newPassword);
      delete user.resetTokenHash;
      delete user.resetTokenExpiresAt;

      db.auditEvents.unshift({
        id: `aud_${Date.now()}`,
        actor: `${user.name} (${user.role})`,
        actorRole: user.role,
        action: 'completed password recovery',
        targetType: 'auth',
        targetId: user.id,
        targetName: user.email,
        reason: 'Password reset via recovery token',
        timestamp: nowLabel(),
      });
    });

    return { success: true, message: 'Password updated.' };
  },
};
