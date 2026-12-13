import { NextFunction, Request, RequestHandler, Response } from 'express';

/** Forwards rejected promises to Express' error middleware (Express 4 does not do this itself). */
export const asyncHandler =
  (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    handler(req, res, next).catch(next);
  };
