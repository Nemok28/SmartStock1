import type { NextFunction, Request, Response } from 'express';
import { getEnvConfig } from '../config/env.ts';
import { logger } from '../config/logger.ts';
import { ERROR_CODES } from '../constants/domain.ts';

export interface FieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors: FieldError[];

  constructor(
    status: number,
    message: string,
    code: string = ERROR_CODES.INTERNAL_ERROR,
    errors: FieldError[] = []
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, ERROR_CODES.NOT_FOUND));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const { isProduction } = getEnvConfig();

  if (err instanceof AppError) {
    if (err.status >= 500) {
      logger.error('Application error', {
        method: req.method,
        path: req.originalUrl,
        status: err.status,
        code: err.code,
        message: err.message,
      });
    }
    res.status(err.status).json({
      success: false,
      message: err.message,
      code: err.code,
      errors: err.errors,
      error: err.message,
    });
    return;
  }

  const legacyErr = err as { status?: number; message?: string; stack?: string };
  const status = typeof legacyErr?.status === 'number' ? legacyErr.status : 500;
  const rawMessage = legacyErr?.message || 'Internal server error';
  const message = isProduction && status >= 500 ? 'Internal server error' : rawMessage;
  const code =
    status === 400
      ? ERROR_CODES.VALIDATION_ERROR
      : status === 401
        ? ERROR_CODES.UNAUTHORIZED
        : status === 403
          ? ERROR_CODES.FORBIDDEN
          : status === 404
            ? ERROR_CODES.NOT_FOUND
            : status === 409
              ? ERROR_CODES.CONFLICT
              : ERROR_CODES.INTERNAL_ERROR;

  logger.error('Unhandled error', {
    method: req.method,
    path: req.originalUrl,
    status,
    message: rawMessage,
    ...(isProduction ? {} : { stack: legacyErr?.stack }),
  });

  res.status(status).json({
    success: false,
    message,
    code,
    errors: [],
    error: message,
  });
}
