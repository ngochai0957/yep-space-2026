import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ERROR_CODES } from '@vacif/contracts';
import { nowIso } from '@vacif/shared-utils';
import type { ApiErrorResponse } from '@vacif/types';
import { AppError, NotFoundError } from '../shared/errors.js';
import type { Logger } from '../shared/logger.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function createErrorHandler(logger: Logger) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof ZodError) {
      const payload: ApiErrorResponse = {
        ok: false,
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Request validation failed',
          details: err.flatten(),
        },
        meta: {
          requestId: req.requestId,
          timestamp: nowIso(),
        },
      };
      res.status(400).json(payload);
      return;
    }

    if (err instanceof AppError) {
      if (err.statusCode >= 500) {
        logger.error({ err, requestId: req.requestId }, err.message);
      } else {
        logger.warn({ err, requestId: req.requestId }, err.message);
      }

      const payload: ApiErrorResponse = {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
        meta: {
          requestId: req.requestId,
          timestamp: nowIso(),
        },
      };
      res.status(err.statusCode).json(payload);
      return;
    }

    logger.error({ err, requestId: req.requestId }, 'Unhandled server error');
    const payload: ApiErrorResponse = {
      ok: false,
      error: {
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'An unexpected internal error occurred',
      },
      meta: {
        requestId: req.requestId,
        timestamp: nowIso(),
      },
    };
    res.status(500).json(payload);
  };
}
