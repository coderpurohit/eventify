import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

interface ErrorBody {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

/** Single place that turns any thrown error into the consistent { success: false, error } shape. */
// Express recognises error handlers by their 4 parameters, so `_next` must stay.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  let status = 500;
  let body: ErrorBody = { success: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } };

  if (err instanceof AppError) {
    status = err.statusCode;
    body = { success: false, error: { code: err.code, message: err.message, details: err.details } };
  } else if (err instanceof ZodError) {
    status = 400;
    const details = err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
    body = {
      success: false,
      error: { code: 'VALIDATION_ERROR', message: details[0]?.message ?? 'Validation failed', details },
    };
  } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    // Safety net for unique-constraint races that slipped past explicit checks.
    status = 409;
    body = { success: false, error: { code: 'DUPLICATE_VALUE', message: 'A record with this value already exists' } };
  } else if (isBodyParserError(err)) {
    status = 400;
    body = { success: false, error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } };
  } else {
    if (env.NODE_ENV !== 'test') console.error(err);
    if (env.NODE_ENV !== 'production' && err instanceof Error) {
      body.error.message = err.message;
    }
  }

  res.status(status).json(body);
}

function isBodyParserError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.parse.failed';
}
