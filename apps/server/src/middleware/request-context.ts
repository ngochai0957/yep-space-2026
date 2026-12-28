import type { NextFunction, Request, Response } from 'express';
import { generateId } from '@vacif/shared-utils';
import type { Logger } from '../shared/logger.js';

declare module 'express-serve-static-core' {
  interface Request {
    requestId?: string;
  }
}

export function createRequestContextMiddleware(logger: Logger) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const requestId = (req.headers['x-request-id'] as string | undefined) ?? generateId('req');
    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);

    const startedAt = Date.now();
    res.on('finish', () => {
      logger.info(
        {
          requestId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Date.now() - startedAt,
        },
        'HTTP request completed',
      );
    });

    next();
  };
}
