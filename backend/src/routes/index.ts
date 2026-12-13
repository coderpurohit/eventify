import { Router } from 'express';
import * as adminController from '../controllers/adminController';
import * as authController from '../controllers/authController';
import * as bookingController from '../controllers/bookingController';
import * as eventController from '../controllers/eventController';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';

const adminOnly = [authenticate, requireRole('ADMIN')];

const authRoutes = Router();
authRoutes.post('/register', asyncHandler(authController.register));
authRoutes.post('/login', asyncHandler(authController.login));
authRoutes.get('/me', authenticate, asyncHandler(authController.me));

const eventRoutes = Router();
// Browsing is public. optionalAuthenticate only lets admins see past events too.
eventRoutes.get('/', optionalAuthenticate, asyncHandler(eventController.list));
eventRoutes.get('/search', optionalAuthenticate, asyncHandler(eventController.list)); // must stay above '/:id'
eventRoutes.get('/:id', asyncHandler(eventController.getOne));
eventRoutes.post('/', ...adminOnly, asyncHandler(eventController.create));
eventRoutes.put('/:id', ...adminOnly, asyncHandler(eventController.update));
eventRoutes.delete('/:id', ...adminOnly, asyncHandler(eventController.remove));
eventRoutes.post('/:id/add-seats', ...adminOnly, asyncHandler(eventController.addSeats));
eventRoutes.post('/:id/book', authenticate, asyncHandler(eventController.book));

const bookingRoutes = Router();
bookingRoutes.use(authenticate);
bookingRoutes.get('/me', asyncHandler(bookingController.listMine)); // must stay above '/:id'
bookingRoutes.get('/:id', asyncHandler(bookingController.getOne));
bookingRoutes.post('/:id/cancel', asyncHandler(bookingController.cancel));

const adminRoutes = Router();
adminRoutes.use(...adminOnly);
adminRoutes.get('/stats', asyncHandler(adminController.stats));
adminRoutes.get('/bookings', asyncHandler(adminController.listBookings));

export const apiRouter = Router();
apiRouter.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
apiRouter.use('/auth', authRoutes);
apiRouter.use('/events', eventRoutes);
apiRouter.use('/bookings', bookingRoutes);
apiRouter.use('/admin', adminRoutes);
