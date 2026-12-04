import 'dotenv/config';
import crypto from 'node:crypto';

export interface AppConfig {
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  isVercel: boolean;
  mongodbUri: string;
  jwtSecret: string;
  jwtExpiresInSeconds: number;
  demoAuthMode: boolean;
  corsOrigins: string[];
}

const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString('hex');

export function getEnvConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const isVercel = Boolean(process.env.VERCEL);
  const demoAuthMode =
    process.env.DEMO_AUTH_MODE !== undefined
      ? process.env.DEMO_AUTH_MODE === 'true'
      : true;

  const configuredSecret = process.env.JWT_SECRET?.trim();
  if (isProduction && !demoAuthMode && !configuredSecret) {
    throw new Error('JWT_SECRET must be set when DEMO_AUTH_MODE is disabled in production.');
  }

  const jwtSecret = configuredSecret || EPHEMERAL_DEV_SECRET;
  const parsedTtl = Number(process.env.JWT_EXPIRES_IN_SECONDS);
  const jwtExpiresInSeconds =
    Number.isFinite(parsedTtl) && parsedTtl > 0 ? Math.floor(parsedTtl) : 86400;

  const corsRaw = (process.env.CORS_ORIGIN || '*').trim();
  const corsOrigins =
    corsRaw === '*'
      ? ['*']
      : corsRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  return {
    port: Number(process.env.PORT) || 3000,
    nodeEnv,
    isProduction,
    isVercel,
    mongodbUri: process.env.MONGODB_URI?.trim() || '',
    jwtSecret,
    jwtExpiresInSeconds,
    demoAuthMode,
    corsOrigins,
  };
}
