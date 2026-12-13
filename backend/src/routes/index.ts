import { Router } from 'express';
import * as authController from '../controllers/authController';
import * as eventController from '../controllers/eventController';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';

const adminOnly = [authenticate, requireRole('ADMIN')];

const authRoutes = Router();
authRoutes.post('/register', asyncHandler(authController.register));
authRoutes.post('/login', asyncHandler(authController.login));
authRoutes.get('/me', authenticate, asyncHandler(authController.me));

const eventRoutes = Router();
eventRoutes.get('/', optionalAuthenticate, asyncHandler(eventController.list));
eventRoutes.get('/search', optionalAuthenticate, asyncHandler(eventController.list));
eventRoutes.get('/:id', asyncHandler(eventController.getOne));
eventRoutes.post('/', ...adminOnly, asyncHandler(eventController.create));
eventRoutes.put('/:id', ...adminOnly, asyncHandler(eventController.update));
eventRoutes.delete('/:id', ...adminOnly, asyncHandler(eventController.remove));
eventRoutes.post('/:id/add-seats', ...adminOnly, asyncHandler(eventController.addSeats));

export const apiRouter = Router();
apiRouter.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
apiRouter.use('/auth', authRoutes);
apiRouter.use('/events', eventRoutes);
