import { BOOKING_REFERENCE_PATTERN, generateBookingReference } from '../src/utils/bookingReference';
import { getEventStatus } from '../src/utils/presenters';
import { registerSchema } from '../src/validators/auth.validators';
import { addSeatsSchema, createEventSchema, eventQuerySchema } from '../src/validators/event.validators';
import { bookTicketsSchema } from '../src/validators/booking.validators';

const HOUR = 60 * 60 * 1000;

describe('getEventStatus', () => {
  const now = new Date('2030-01-01T12:00:00Z');

  it('is UPCOMING for a future event with seats', () => {
    expect(getEventStatus({ dateTime: new Date(now.getTime() + HOUR), availableSeats: 5 }, now)).toBe('UPCOMING');
  });
  it('is SOLD_OUT for a future event without seats', () => {
    expect(getEventStatus({ dateTime: new Date(now.getTime() + HOUR), availableSeats: 0 }, now)).toBe('SOLD_OUT');
  });
  it('is PAST once the start time is reached, even when sold out', () => {
    expect(getEventStatus({ dateTime: now, availableSeats: 0 }, now)).toBe('PAST');
    expect(getEventStatus({ dateTime: new Date(now.getTime() - HOUR), availableSeats: 9 }, now)).toBe('PAST');
  });
});

describe('generateBookingReference', () => {
  it('produces readable, well-formed and (practically) unique references', () => {
    const references = Array.from({ length: 2000 }, generateBookingReference);
    expect(references.every((r) => BOOKING_REFERENCE_PATTERN.test(r))).toBe(true);
    expect(new Set(references).size).toBe(references.length);
  });
});

describe('validators', () => {
  it('registerSchema strips any role supplied by the client', () => {
    const parsed = registerSchema.parse({ name: 'Asha', email: 'A@B.com', password: 'abcdefg1', role: 'ADMIN' });
    expect(parsed).toEqual({ name: 'Asha', email: 'a@b.com', password: 'abcdefg1' });
  });

  it('bookTicketsSchema accepts only whole numbers of at least 1', () => {
    expect(bookTicketsSchema.safeParse({ tickets: 1 }).success).toBe(true);
    for (const tickets of [0, -1, 1.2, '3', null, undefined, NaN]) {
      expect(bookTicketsSchema.safeParse({ tickets }).success).toBe(false);
    }
  });

  it('addSeatsSchema accepts only positive whole numbers', () => {
    expect(addSeatsSchema.safeParse({ seats: 50 }).success).toBe(true);
    for (const seats of [0, -3, 2.5, '5']) expect(addSeatsSchema.safeParse({ seats }).success).toBe(false);
  });

  it('createEventSchema normalises the code and rejects a past date', () => {
    const base = {
      eventCode: ' abc-1 ',
      name: 'Valid Event',
      description: 'Long enough description.',
      venue: 'Hall',
      category: 'SPORTS',
      dateTime: new Date(Date.now() + 24 * HOUR).toISOString(),
      ticketPrice: 10,
      availableSeats: 5,
    };
    expect(createEventSchema.parse(base).eventCode).toBe('ABC-1');
    expect(createEventSchema.safeParse({ ...base, dateTime: new Date(Date.now() - HOUR).toISOString() }).success).toBe(false);
  });

  it('eventQuerySchema applies defaults and treats blanks as "not set"', () => {
    const parsed = eventQuerySchema.parse({ name: '', minPrice: '', page: '' });
    expect(parsed).toMatchObject({ scope: 'upcoming', sortBy: 'date', order: 'asc', page: 1, limit: 12 });
    expect(parsed.name).toBeUndefined();
    expect(parsed.minPrice).toBeUndefined();
  });
});
