import type { NextFunction, Request, Response } from 'express';
import { ERROR_CODES } from '../constants/domain.ts';
import { AppError, type FieldError } from './errorHandler.ts';

export type BodyValidator<T> = (body: unknown) => { data?: T; errors: FieldError[] };

export function validateBody<T>(validator: BodyValidator<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = validator(req.body);
    if (result.errors.length > 0 || result.data === undefined) {
      const summary = result.errors[0]?.message || 'Validation failed.';
      next(new AppError(400, summary, ERROR_CODES.VALIDATION_ERROR, result.errors));
      return;
    }
    req.body = result.data;
    next();
  };
}
