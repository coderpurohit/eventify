import { Prisma, Role } from '@prisma/client';
import { prisma } from '../config/db';
import { AppError } from '../utils/AppError';
import { generateBookingReference } from '../utils/bookingReference';
import { toBookingDto } from '../utils/presenters';
import { buildPageMeta } from '../utils/response';
import { BookingListQuery } from '../validators/booking.validators';

const bookingInclude = {
  event: {
    select: { id: true, name: true, eventCode: true, venue: true, category: true, dateTime: true, imageUrl: true },
  },
} satisfies Prisma.BookingInclude;

const MAX_REFERENCE_ATTEMPTS = 3;

/**
 * Books tickets for an event.
 *
 * Overbooking is prevented by ONE conditional UPDATE inside the transaction:
 *
 *   UPDATE "Event" SET "availableSeats" = "availableSeats" - n
 *   WHERE id = ? AND "availableSeats" >= n AND "dateTime" > now
 *
 * Postgres locks the row while it updates it. A concurrent request waits, then re-checks the
 * WHERE clause against the new seat count, so two buyers can never both take the last seat.
 * We never "read the seats, then write the seats", which is what causes race conditions.
 */
export async function bookTickets(userId: string, eventId: string, tickets: number) {
  for (let attempt = 1; attempt <= MAX_REFERENCE_ATTEMPTS; attempt++) {
    try {
      return await createBooking(userId, eventId, tickets);
    } catch (error) {
      // Astronomically unlikely, but a reference collision is simply retried with a new reference.
      const isReferenceCollision =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        String(error.meta?.target).includes('bookingReference');
      if (!isReferenceCollision || attempt === MAX_REFERENCE_ATTEMPTS) throw error;
    }
  }
  throw new AppError(500, 'BOOKING_FAILED', 'Could not create the booking');
}

async function createBooking(userId: string, eventId: string, tickets: number) {
  return prisma.$transaction(async (tx) => {
    const updatedRows = await tx.$executeRaw`
      UPDATE "Event"
      SET "availableSeats" = "availableSeats" - ${tickets}::int,
          "updatedAt" = (NOW() AT TIME ZONE 'UTC')
      WHERE "id" = ${eventId}
        AND "availableSeats" >= ${tickets}::int
        AND "dateTime" > (NOW() AT TIME ZONE 'UTC')`;

    if (updatedRows === 0) {
      // Nothing was changed. Work out why, so the client gets a precise message.
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      if (event.dateTime.getTime() <= Date.now()) {
        throw new AppError(400, 'EVENT_ALREADY_STARTED', 'This event has already started and can no longer be booked');
      }
      if (event.availableSeats === 0) {
        throw new AppError(409, 'SOLD_OUT', 'This event is sold out');
      }
      throw new AppError(
        409,
        'INSUFFICIENT_SEATS',
        `Only ${event.availableSeats} seat${event.availableSeats === 1 ? ' is' : 's are'} left for this event`,
      );
    }

    // Our UPDATE holds the row lock until commit, so the price we read here cannot change underneath us.
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { ticketPrice: true } });

    const booking = await tx.booking.create({
      data: {
        bookingReference: generateBookingReference(),
        userId,
        eventId,
        tickets,
        ticketPriceAtBooking: event.ticketPrice,
        totalPrice: event.ticketPrice.mul(tickets), // Decimal arithmetic: no floating point errors
        status: 'CONFIRMED',
      },
      include: bookingInclude,
    });

    return toBookingDto(booking);
  });
}

/**
 * Cancels a booking and returns its seats.
 *
 * The status flip is a single conditional UPDATE ("only if still CONFIRMED, owned by this user and
 * the event has not started"). Only one of several simultaneous cancel requests can change a row,
 * so seats are restored exactly once. Seats are restored in the same transaction.
 */
export async function cancelBooking(userId: string, bookingId: string) {
  return prisma.$transaction(async (tx) => {
    const cancelledRows = await tx.$executeRaw`
      UPDATE "Booking" AS b
      SET "status" = 'CANCELLED',
          "cancelledAt" = (NOW() AT TIME ZONE 'UTC')
      FROM "Event" AS e
      WHERE b."id" = ${bookingId}
        AND b."userId" = ${userId}
        AND b."status" = 'CONFIRMED'
        AND e."id" = b."eventId"
        AND e."dateTime" > (NOW() AT TIME ZONE 'UTC')`;

    if (cancelledRows === 0) {
      const booking = await tx.booking.findUnique({ where: { id: bookingId }, include: bookingInclude });
      if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      if (booking.userId !== userId) {
        throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings');
      }
      if (booking.status === 'CANCELLED') {
        throw new AppError(409, 'ALREADY_CANCELLED', 'This booking has already been cancelled');
      }
      throw new AppError(
        400,
        'CANNOT_CANCEL_AFTER_START',
        'This event has already started, so the booking can no longer be cancelled',
      );
    }

    const booking = await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, include: bookingInclude });

    // Atomic increment: safe against concurrent bookings and add-seats calls.
    await tx.event.update({
      where: { id: booking.eventId },
      data: { availableSeats: { increment: booking.tickets } },
    });

    return toBookingDto(booking);
  });
}

/** The logged-in user's bookings (newest first) plus summary numbers for the whole history. */
export async function listUserBookings(userId: string, query: BookingListQuery) {
  const where: Prisma.BookingWhereInput = { userId, ...(query.status ? { status: query.status } : {}) };

  const [total, bookings, byStatusRaw] = await prisma.$transaction([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.booking.groupBy({
      by: ['status'],
      where: { userId },
      orderBy: { status: 'asc' },
      _count: { _all: true },
      _sum: { tickets: true },
    }),
  ]);

  // Prisma cannot infer groupBy's result type inside $transaction([...]), so state the shape here.
  const byStatus = byStatusRaw as unknown as {
    status: string;
    _count: { _all: number };
    _sum: { tickets: number | null };
  }[];
  const confirmed = byStatus.find((row) => row.status === 'CONFIRMED');
  const cancelled = byStatus.find((row) => row.status === 'CANCELLED');
  const summary = {
    totalBookings: (confirmed?._count._all ?? 0) + (cancelled?._count._all ?? 0),
    confirmedBookings: confirmed?._count._all ?? 0,
    cancelledBookings: cancelled?._count._all ?? 0,
    totalTickets: confirmed?._sum.tickets ?? 0, // tickets the customer actually holds
  };

  return {
    bookings: bookings.map((b) => toBookingDto(b)),
    summary,
    meta: buildPageMeta(query.page, query.limit, total),
  };
}

/** A single booking: visible to its owner and to admins only. */
export async function getBooking(bookingId: string, viewer: { id: string; role: Role }) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: bookingInclude });
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (booking.userId !== viewer.id && viewer.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'You can only view your own bookings');
  }
  return toBookingDto(booking);
}

/** Admin view of every booking, with search, status filter and pagination. */
export async function listAllBookings(query: BookingListQuery) {
  const where: Prisma.BookingWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.q
      ? {
          OR: [
            { bookingReference: { contains: query.q, mode: 'insensitive' } },
            { user: { name: { contains: query.q, mode: 'insensitive' } } },
            { user: { email: { contains: query.q, mode: 'insensitive' } } },
            { event: { name: { contains: query.q, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [total, bookings] = await prisma.$transaction([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: { ...bookingInclude, user: { select: { id: true, name: true, email: true } } },
      orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return { bookings: bookings.map((b) => toBookingDto(b)), meta: buildPageMeta(query.page, query.limit, total) };
}
