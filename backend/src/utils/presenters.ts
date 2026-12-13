import { Booking, Event, Prisma, User } from '@prisma/client';

export type EventStatus = 'UPCOMING' | 'SOLD_OUT' | 'PAST';

/** Derived state of an event. "Past" wins over "sold out". */
export function getEventStatus(
  event: Pick<Event, 'dateTime' | 'availableSeats'>,
  now: Date = new Date(),
): EventStatus {
  if (event.dateTime.getTime() <= now.getTime()) return 'PAST';
  if (event.availableSeats <= 0) return 'SOLD_OUT';
  return 'UPCOMING';
}

const money = (value: Prisma.Decimal) => value.toFixed(2);

export function toEventDto(event: Event) {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: money(event.ticketPrice),
    availableSeats: event.availableSeats,
    imageUrl: event.imageUrl,
    status: getEventStatus(event),
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

/** Never includes the password hash. */
export function toUserDto(user: Pick<User, 'id' | 'name' | 'email' | 'role' | 'createdAt'>) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

type BookingWithRelations = Booking & {
  event: Pick<Event, 'id' | 'name' | 'eventCode' | 'venue' | 'category' | 'dateTime' | 'imageUrl'>;
  user?: Pick<User, 'id' | 'name' | 'email'>;
};

export function toBookingDto(booking: BookingWithRelations, now: Date = new Date()) {
  return {
    id: booking.id,
    bookingReference: booking.bookingReference,
    tickets: booking.tickets,
    ticketPriceAtBooking: money(booking.ticketPriceAtBooking),
    totalPrice: money(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    // The server decides, so the UI never has to guess about time zones.
    canCancel: booking.status === 'CONFIRMED' && booking.event.dateTime.getTime() > now.getTime(),
    event: {
      id: booking.event.id,
      name: booking.event.name,
      eventCode: booking.event.eventCode,
      venue: booking.event.venue,
      category: booking.event.category,
      dateTime: booking.event.dateTime,
      imageUrl: booking.event.imageUrl,
    },
    ...(booking.user ? { user: booking.user } : {}),
  };
}
