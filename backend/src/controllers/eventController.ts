import { Request, Response } from 'express';
import * as eventService from '../services/eventService';
import * as bookingService from '../services/bookingService';
import { requireUser } from '../middleware/auth';
import { sendSuccess } from '../utils/response';
import {
  addSeatsSchema,
  createEventSchema,
  eventQuerySchema,
  updateEventSchema,
} from '../validators/event.validators';
import { bookTicketsSchema } from '../validators/booking.validators';

// Express types route params as `string | string[]` in some versions; ours are always one string.
const idParam = (req: Request) => String(req.params.id);

export async function list(req: Request, res: Response) {
  const query = eventQuerySchema.parse(req.query);
  const { events, meta } = await eventService.listEvents(query, req.user?.role);
  sendSuccess(res, events, 200, meta);
}

export async function getOne(req: Request, res: Response) {
  sendSuccess(res, await eventService.getEventById(idParam(req)));
}

export async function create(req: Request, res: Response) {
  const event = await eventService.createEvent(createEventSchema.parse(req.body));
  sendSuccess(res, event, 201);
}

export async function update(req: Request, res: Response) {
  const event = await eventService.updateEvent(idParam(req), updateEventSchema.parse(req.body));
  sendSuccess(res, event);
}

export async function remove(req: Request, res: Response) {
  await eventService.deleteEvent(idParam(req));
  sendSuccess(res, { message: 'Event deleted' });
}

export async function addSeats(req: Request, res: Response) {
  const { seats } = addSeatsSchema.parse(req.body);
  sendSuccess(res, await eventService.addSeats(idParam(req), seats));
}

export async function book(req: Request, res: Response) {
  const { tickets } = bookTicketsSchema.parse(req.body);
  const booking = await bookingService.bookTickets(requireUser(req).id, idParam(req), tickets);
  sendSuccess(res, booking, 201);
}
