import { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/db';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Returns the user attached by `authenticate`, or throws 401 (also narrows the type for controllers). */
export function requireUser(req: Request): AuthUser {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  return req.user;
}

/** Verifies the bearer token and loads the user, so deleted users and role changes take effect immediately. */
async function resolveUser(req: Request): Promise<AuthUser | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;

  const token = header.slice('Bearer '.length).trim();
  let userId: string;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (typeof payload === 'string' || typeof payload.sub !== 'string') return null;
    userId = payload.sub;
  } catch {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
  return user;
}

/** Rejects the request unless it carries a valid token. */
export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  if (!req.headers.authorization) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  const user = await resolveUser(req);
  if (!user) throw new AppError(401, 'INVALID_TOKEN', 'Your session is invalid or has expired. Please sign in again.');
  req.user = user;
  next();
});

/** Attaches the user when a valid token is present, otherwise continues anonymously. */
export const optionalAuthenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  req.user = (await resolveUser(req)) ?? undefined;
  next();
});

/** Allows only the given roles. Must run after `authenticate`. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
    }
    next();
  };
