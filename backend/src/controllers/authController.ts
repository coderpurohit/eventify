import { Request, Response } from 'express';
import * as authService from '../services/authService';
import { requireUser } from '../middleware/auth';
import { sendSuccess } from '../utils/response';
import { loginSchema, registerSchema } from '../validators/auth.validators';

export async function register(req: Request, res: Response) {
  const result = await authService.register(registerSchema.parse(req.body));
  sendSuccess(res, result, 201);
}

export async function login(req: Request, res: Response) {
  const result = await authService.login(loginSchema.parse(req.body));
  sendSuccess(res, result);
}

export async function me(req: Request, res: Response) {
  sendSuccess(res, await authService.getProfile(requireUser(req).id));
}
