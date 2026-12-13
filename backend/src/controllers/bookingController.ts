import { Request, Response } from 'express';
import * as bookingService from '../services/bookingService';
import { requireUser } from '../middleware/auth';
import { sendSuccess } from '../utils/response';
import { bookingListQuerySchema } from '../validators/booking.validators';

const idParam = (req: Request) => String(req.params.id);

export async function listMine(req: Request, res: Response) {
  const query = bookingListQuerySchema.parse(req.query);
  const { bookings, summary, meta } = await bookingService.listUserBookings(requireUser(req).id, query);
  res.json({ success: true, data: bookings, summary, meta });
}

export async function getOne(req: Request, res: Response) {
  sendSuccess(res, await bookingService.getBooking(idParam(req), requireUser(req)));
}

export async function cancel(req: Request, res: Response) {
  sendSuccess(res, await bookingService.cancelBooking(requireUser(req).id, idParam(req)));
}
