import { Request, Response } from 'express';
import * as bookingService from '../services/bookingService';
import * as statsService from '../services/statsService';
import { sendSuccess } from '../utils/response';
import { bookingListQuerySchema } from '../validators/booking.validators';

export async function stats(_req: Request, res: Response) {
  sendSuccess(res, await statsService.getDashboardStats());
}

export async function listBookings(req: Request, res: Response) {
  const query = bookingListQuerySchema.parse(req.query);
  const { bookings, meta } = await bookingService.listAllBookings(query);
  sendSuccess(res, bookings, 200, meta);
}
