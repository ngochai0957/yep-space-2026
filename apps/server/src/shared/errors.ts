import { ERROR_CODES } from '@vacif/contracts';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(options: {
    message: string;
    statusCode?: number;
    code?: string;
    details?: unknown;
    isOperational?: boolean;
  }) {
    super(options.message);
    this.name = 'AppError';
    this.statusCode = options.statusCode ?? 500;
    this.code = options.code ?? ERROR_CODES.INTERNAL_ERROR;
    this.details = options.details;
    this.isOperational = options.isOperational ?? true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super({
      message,
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      details,
    });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super({
      message,
      statusCode: 401,
      code: ERROR_CODES.UNAUTHORIZED,
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', code: string = ERROR_CODES.FORBIDDEN) {
    super({
      message,
      statusCode: 403,
      code,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, details?: unknown) {
    super({
      message,
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      details,
    });
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code: string = ERROR_CODES.CONFLICT, details?: unknown) {
    super({
      message,
      statusCode: 409,
      code,
      details,
    });
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many login attempts. Please try again later.') {
    super({
      message,
      statusCode: 429,
      code: ERROR_CODES.RATE_LIMITED,
    });
  }
}

export class StorageError extends AppError {
  constructor(message: string, code: string = ERROR_CODES.INTERNAL_ERROR, details?: unknown) {
    super({
      message,
      statusCode: 500,
      code,
      details,
    });
  }
}
