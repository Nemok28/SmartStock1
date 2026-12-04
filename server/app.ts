import crypto from 'node:crypto';
import express from 'express';
import { getEnvConfig } from './config/env.ts';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.ts';
import { createApiRouter } from './routes/index.ts';

/** Builds the modular Express app with security headers, CORS, and /api + /api/v1 routes. */
export function createApiApp(): express.Express {
  const app = express();
  const { corsOrigins } = getEnvConfig();

  app.disable('x-powered-by');

  app.use((req, res, next) => {
    req.requestId = req.header('x-request-id') || crypto.randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');

    const origin = req.header('origin');
    if (corsOrigins.includes('*')) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (origin && corsOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,x-user-id,x-request-id');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  const apiRouter = createApiRouter();
  app.use('/api/v1', apiRouter);
  app.use('/api', apiRouter);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
