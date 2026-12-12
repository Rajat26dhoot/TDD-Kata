import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, BadRequestError } from '../errors/AppError';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  const normalized = error instanceof ZodError
    ? new BadRequestError('Request validation failed', error.flatten())
    : error instanceof AppError
      ? error
      : undefined;
  const statusCode = normalized?.statusCode ?? 500;
  response.status(statusCode).json({
    success: false,
    error: {
      code: normalized?.code ?? 'INTERNAL_SERVER_ERROR',
      message: normalized?.message ?? 'An unexpected error occurred',
      ...(normalized?.details === undefined ? {} : { details: normalized.details })
    }
  });
};
