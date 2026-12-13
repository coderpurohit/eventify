import { Prisma, Role } from '@prisma/client';
import { prisma } from '../config/db';
import { AppError } from '../utils/AppError';
import { buildPageMeta } from '../utils/response';
import { toEventDto } from '../utils/presenters';
import { CreateEventInput, EventQuery, UpdateEventInput } from '../validators/event.validators';

const duplicateCodeError = () =>
  new AppError(409, 'DUPLICATE_EVENT_CODE', 'An event with this event code already exists');

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** Prices arrive as JS numbers with at most 2 decimals; convert through a string to stay exact. */
const toDecimal = (value: number) => new Prisma.Decimal(value.toFixed(2));

/**
 * Lists events with filtering, sorting and pagination.
 * Regular visitors only ever see upcoming events; admins may ask for past ones too.
 */
export async function listEvents(query: EventQuery, viewerRole?: Role) {
  const now = new Date();
  const scope = viewerRole === 'ADMIN' ? query.scope : 'upcoming';

  // Several operators can share one `dateTime` filter (e.g. "after now" AND "before dateTo").
  const dateTime: Prisma.DateTimeFilter = {};
  if (scope === 'upcoming') dateTime.gt = now;
  if (query.dateFrom) dateTime.gte = query.dateFrom;
  let latest: Date | undefined = scope === 'past' ? now : undefined;
  if (query.dateTo && (!latest || query.dateTo < latest)) latest = query.dateTo;
  if (latest) dateTime.lte = latest;

  const where: Prisma.EventWhereInput = {};
  if (Object.keys(dateTime).length > 0) where.dateTime = dateTime;
  if (query.category) where.category = query.category;
  if (query.name) where.name = { contains: query.name, mode: 'insensitive' };
  if (query.venue) where.venue = { contains: query.venue, mode: 'insensitive' };
  if (query.availability === 'available') where.availableSeats = { gt: 0 };
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(query.minPrice !== undefined ? { gte: toDecimal(query.minPrice) } : {}),
      ...(query.maxPrice !== undefined ? { lte: toDecimal(query.maxPrice) } : {}),
    };
  }
  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: 'insensitive' } },
      { venue: { contains: query.q, mode: 'insensitive' } },
      { eventCode: { contains: query.q, mode: 'insensitive' } },
    ];
  }

  // `id` as a tie-breaker keeps pagination stable when many events share a date or price.
  const orderBy: Prisma.EventOrderByWithRelationInput[] =
    query.sortBy === 'price'
      ? [{ ticketPrice: query.order }, { id: 'asc' }]
      : query.sortBy === 'name'
        ? [{ name: query.order }, { id: 'asc' }]
        : [{ dateTime: query.order }, { id: 'asc' }];

  const [total, events] = await prisma.$transaction([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return { events: events.map(toEventDto), meta: buildPageMeta(query.page, query.limit, total) };
}

export async function getEventById(id: string) {
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  return toEventDto(event);
}

export async function createEvent(input: CreateEventInput) {
  try {
    const event = await prisma.event.create({
      data: {
        eventCode: input.eventCode,
        name: input.name,
        description: input.description,
        venue: input.venue,
        category: input.category,
        dateTime: input.dateTime,
        ticketPrice: toDecimal(input.ticketPrice),
        availableSeats: input.availableSeats,
        imageUrl: input.imageUrl ?? null,
      },
    });
    return toEventDto(event);
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicateCodeError();
    throw error;
  }
}

export async function updateEvent(id: string, input: UpdateEventInput) {
  const existing = await prisma.event.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');

  try {
    // Only the provided fields are written, so everything else is preserved.
    // Changing the price does not touch existing bookings: they keep ticketPriceAtBooking.
    const event = await prisma.event.update({
      where: { id },
      data: {
        ...(input.eventCode !== undefined && { eventCode: input.eventCode }),
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.venue !== undefined && { venue: input.venue }),
        ...(input.category !== undefined && { category: input.category }),
        ...(input.dateTime !== undefined && { dateTime: input.dateTime }),
        ...(input.ticketPrice !== undefined && { ticketPrice: toDecimal(input.ticketPrice) }),
        ...(input.imageUrl !== undefined && { imageUrl: input.imageUrl }),
      },
    });
    return toEventDto(event);
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicateCodeError();
    throw error;
  }
}

/**
 * Deletes an event. Events that still have confirmed bookings are protected, because deleting
 * them would silently take customers' tickets away. Cancelled bookings are removed with the event.
 */
export async function deleteEvent(id: string) {
  await prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id }, select: { id: true } });
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');

    const confirmedBookings = await tx.booking.count({ where: { eventId: id, status: 'CONFIRMED' } });
    if (confirmedBookings > 0) {
      throw new AppError(
        409,
        'EVENT_HAS_BOOKINGS',
        `This event has ${confirmedBookings} confirmed booking${confirmedBookings === 1 ? '' : 's'} and cannot be deleted`,
      );
    }

    await tx.booking.deleteMany({ where: { eventId: id } });
    await tx.event.delete({ where: { id } });
  });
}

/** Atomic increment: safe even while customers are booking at the same moment. */
export async function addSeats(id: string, seats: number) {
  try {
    const event = await prisma.event.update({
      where: { id },
      data: { availableSeats: { increment: seats } },
    });
    return toEventDto(event);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    }
    throw error;
  }
}
