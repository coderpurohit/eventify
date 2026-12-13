import { prisma } from '../src/config/db';
import { BOOKING_REFERENCE_PATTERN } from '../src/utils/bookingReference';
import { api, bearer, createEvent, createUser, daysFromNow, resetDatabase, seatsOf } from './helpers';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const book = (user: Parameters<typeof bearer>[0], eventId: string, body: unknown) =>
  api().post(`/api/events/${eventId}/book`).set(bearer(user)).send(body as object);

describe('POST /api/events/:id/book', () => {
  it('books tickets, stores the full record and reduces the seats', async () => {
    const user = await createUser();
    const event = await createEvent({ ticketPrice: '1499.50', availableSeats: 10 });

    const res = await book(user, event.id, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      tickets: 3,
      ticketPriceAtBooking: '1499.50',
      totalPrice: '4498.50', // exact decimal arithmetic: 1499.50 x 3
      status: 'CONFIRMED',
      cancelledAt: null,
      canCancel: true,
      event: { id: event.id, name: event.name },
    });
    expect(res.body.data.bookingReference).toMatch(BOOKING_REFERENCE_PATTERN);

    expect(await seatsOf(event.id)).toBe(7);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.data.id } });
    expect(stored).toMatchObject({ userId: user.id, eventId: event.id, tickets: 3, status: 'CONFIRMED' });
    expect(stored.bookedAt).toBeInstanceOf(Date);
  });

  it('calculates totals without floating point drift', async () => {
    const user = await createUser();
    const event = await createEvent({ ticketPrice: '0.10', availableSeats: 100 });
    const res = await book(user, event.id, { tickets: 3 });
    expect(res.body.data.totalPrice).toBe('0.30'); // 0.1 * 3 === 0.30000000000000004 with floats
  });

  it('generates a unique reference for every booking', async () => {
    const user = await createUser();
    const event = await createEvent();
    const first = await book(user, event.id, { tickets: 1 });
    const second = await book(user, event.id, { tickets: 1 });
    expect(first.body.data.bookingReference).not.toBe(second.body.data.bookingReference);
  });

  it('requires authentication', async () => {
    const event = await createEvent();
    const res = await api().post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
    expect(await seatsOf(event.id)).toBe(100);
  });

  it.each([
    ['zero', { tickets: 0 }],
    ['negative', { tickets: -2 }],
    ['fractional', { tickets: 1.5 }],
    ['a numeric string', { tickets: '2' }],
    ['text', { tickets: 'many' }],
    ['null', { tickets: null }],
    ['missing', {}],
  ])('rejects a ticket count that is %s, and does not change the seats', async (_label, body) => {
    const user = await createUser();
    const event = await createEvent({ availableSeats: 20 });

    const res = await book(user, event.id, body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await seatsOf(event.id)).toBe(20);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects more tickets than seats available with 409 and changes nothing', async () => {
    const user = await createUser();
    const event = await createEvent({ availableSeats: 3 });

    const res = await book(user, event.id, { tickets: 4 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(res.body.error.message).toMatch(/3 seats/);
    expect(await seatsOf(event.id)).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('allows booking exactly the remaining seats, which sells the event out', async () => {
    const user = await createUser();
    const event = await createEvent({ availableSeats: 3 });

    expect((await book(user, event.id, { tickets: 3 })).status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);

    const soldOut = await book(user, event.id, { tickets: 1 });
    expect(soldOut.status).toBe(409);
    expect(soldOut.body.error.code).toBe('SOLD_OUT');
    expect((await api().get(`/api/events/${event.id}`)).body.data.status).toBe('SOLD_OUT');
  });

  it('rejects booking an event that has already started, and changes nothing', async () => {
    const user = await createUser();
    const event = await createEvent({ dateTime: daysFromNow(-1), availableSeats: 50 });

    const res = await book(user, event.id, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(await seatsOf(event.id)).toBe(50);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('returns 404 for an unknown event', async () => {
    const user = await createUser();
    const res = await book(user, 'does-not-exist', { tickets: 1 });
    expect(res.status).toBe(404);
  });
});

describe('Historical prices', () => {
  it('keeps old bookings unchanged when the event price is later edited', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const user = await createUser();
    const event = await createEvent({ ticketPrice: '500.00' });
    await book(user, event.id, { tickets: 2 }).expect(201);

    await api().put(`/api/events/${event.id}`).set(bearer(admin)).send({ ticketPrice: 900 }).expect(200);
    const afterEdit = await book(user, event.id, { tickets: 1 });

    expect(afterEdit.body.data).toMatchObject({ ticketPriceAtBooking: '900.00', totalPrice: '900.00' });

    const mine = await api().get('/api/bookings/me').set(bearer(user));
    const byPrice = mine.body.data.map((b: { ticketPriceAtBooking: string; totalPrice: string }) => [
      b.ticketPriceAtBooking,
      b.totalPrice,
    ]);
    expect(byPrice).toEqual(expect.arrayContaining([['500.00', '1000.00'], ['900.00', '900.00']]));
  });
});

describe('Concurrency: overbooking is impossible', () => {
  it('sells exactly the available seats when many users book the last seats at once', async () => {
    const event = await createEvent({ availableSeats: 5 });
    const users = await Promise.all(Array.from({ length: 15 }, () => createUser()));

    const results = await Promise.all(users.map((user) => book(user, event.id, { tickets: 1 })));

    const succeeded = results.filter((r) => r.status === 201).length;
    const rejected = results.filter((r) => r.status === 409).length;
    expect(succeeded).toBe(5);
    expect(rejected).toBe(10);
    expect(await seatsOf(event.id)).toBe(0);
    expect(await prisma.booking.count({ where: { eventId: event.id, status: 'CONFIRMED' } })).toBe(5);
  });

  it('never sells more tickets than exist when requests ask for different quantities', async () => {
    const event = await createEvent({ availableSeats: 10 });
    const users = await Promise.all(Array.from({ length: 8 }, () => createUser()));

    const results = await Promise.all(users.map((user, i) => book(user, event.id, { tickets: (i % 4) + 1 })));

    const soldTickets = results
      .filter((r) => r.status === 201)
      .reduce((sum, r) => sum + (r.body.data.tickets as number), 0);
    const seatsLeft = await seatsOf(event.id);

    expect(seatsLeft).toBeGreaterThanOrEqual(0);
    expect(soldTickets + seatsLeft).toBe(10); // every seat is accounted for exactly once
    const stored = await prisma.booking.aggregate({ where: { eventId: event.id }, _sum: { tickets: true } });
    expect(stored._sum.tickets).toBe(soldTickets);
  });

  it('keeps seat counts correct when bookings and cancellations happen at the same time', async () => {
    const event = await createEvent({ availableSeats: 10 });
    const buyer = await createUser();
    const first = await book(buyer, event.id, { tickets: 4 }); // 6 seats left
    const others = await Promise.all(Array.from({ length: 6 }, () => createUser()));

    const results = await Promise.all([
      api().post(`/api/bookings/${first.body.data.id}/cancel`).set(bearer(buyer)),
      ...others.map((user) => book(user, event.id, { tickets: 1 })),
    ]);

    expect(results[0].status).toBe(200);
    const newlySold = results.slice(1).filter((r) => r.status === 201).length;
    expect(newlySold).toBe(6); // 6 free seats were enough for all of them; the cancellation only adds more
    expect(await seatsOf(event.id)).toBe(10 - newlySold); // 4 returned, 6 taken
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels a booking and returns its seats', async () => {
    const user = await createUser();
    const event = await createEvent({ availableSeats: 10 });
    const booked = await book(user, event.id, { tickets: 4 });
    expect(await seatsOf(event.id)).toBe(6);

    const res = await api().post(`/api/bookings/${booked.body.data.id}/cancel`).set(bearer(user));

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'CANCELLED', canCancel: false });
    expect(res.body.data.cancelledAt).toEqual(expect.any(String));
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('does not let another user cancel the booking', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const event = await createEvent({ availableSeats: 10 });
    const booked = await book(owner, event.id, { tickets: 2 });

    const res = await api().post(`/api/bookings/${booked.body.data.id}/cancel`).set(bearer(stranger));

    expect(res.status).toBe(403);
    expect(await seatsOf(event.id)).toBe(8);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.data.id } })).status).toBe('CONFIRMED');
  });

  it('does not let an admin cancel someone else’s booking either', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent();
    const booked = await book(owner, event.id, { tickets: 1 });

    const res = await api().post(`/api/bookings/${booked.body.data.id}/cancel`).set(bearer(admin));
    expect(res.status).toBe(403);
  });

  it('cannot cancel twice, and seats are restored only once', async () => {
    const user = await createUser();
    const event = await createEvent({ availableSeats: 10 });
    const booked = await book(user, event.id, { tickets: 4 });
    const url = `/api/bookings/${booked.body.data.id}/cancel`;

    await api().post(url).set(bearer(user)).expect(200);
    const second = await api().post(url).set(bearer(user));

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ALREADY_CANCELLED');
    expect(await seatsOf(event.id)).toBe(10); // not 14
  });

  it('restores seats only once even if the cancel request is sent several times at once', async () => {
    const user = await createUser();
    const event = await createEvent({ availableSeats: 10 });
    const booked = await book(user, event.id, { tickets: 4 });
    const url = `/api/bookings/${booked.body.data.id}/cancel`;

    const results = await Promise.all(Array.from({ length: 6 }, () => api().post(url).set(bearer(user))));

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(5);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('cannot cancel after the event has started', async () => {
    const user = await createUser();
    const event = await createEvent({ availableSeats: 10 });
    const booked = await book(user, event.id, { tickets: 2 });
    await prisma.event.update({ where: { id: event.id }, data: { dateTime: daysFromNow(-1) } }); // the event starts

    const res = await api().post(`/api/bookings/${booked.body.data.id}/cancel`).set(bearer(user));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CANNOT_CANCEL_AFTER_START');
    expect(await seatsOf(event.id)).toBe(8);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.data.id } })).status).toBe('CONFIRMED');
  });

  it('requires authentication and returns 404 for unknown bookings', async () => {
    const user = await createUser();
    expect((await api().post('/api/bookings/some-id/cancel')).status).toBe(401);
    expect((await api().post('/api/bookings/some-id/cancel').set(bearer(user))).status).toBe(404);
  });
});

describe('GET /api/bookings/me', () => {
  it('lists only my bookings, newest first, with summary numbers', async () => {
    const me = await createUser();
    const other = await createUser();
    const event = await createEvent({ availableSeats: 50 });

    const first = await book(me, event.id, { tickets: 2 });
    await book(me, event.id, { tickets: 3 }).expect(201);
    await book(other, event.id, { tickets: 5 }).expect(201);
    await api().post(`/api/bookings/${first.body.data.id}/cancel`).set(bearer(me)).expect(200);

    const res = await api().get('/api/bookings/me').set(bearer(me));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].tickets).toBe(3); // newest first
    expect(res.body.data.every((b: { event: { id: string } }) => b.event.id === event.id)).toBe(true);
    expect(res.body.summary).toEqual({ totalBookings: 2, confirmedBookings: 1, cancelledBookings: 1, totalTickets: 3 });
  });

  it('filters by status and paginates', async () => {
    const me = await createUser();
    const event = await createEvent({ availableSeats: 50 });
    for (let i = 0; i < 3; i++) await book(me, event.id, { tickets: 1 }).expect(201);
    const toCancel = await book(me, event.id, { tickets: 1 });
    await api().post(`/api/bookings/${toCancel.body.data.id}/cancel`).set(bearer(me)).expect(200);

    const cancelled = await api().get('/api/bookings/me?status=CANCELLED').set(bearer(me));
    const page = await api().get('/api/bookings/me?limit=2&page=2').set(bearer(me));

    expect(cancelled.body.data).toHaveLength(1);
    expect(page.body.data).toHaveLength(2);
    expect(page.body.meta).toMatchObject({ page: 2, limit: 2, total: 4, totalPages: 2 });
  });

  it('returns an empty history for a new user', async () => {
    const me = await createUser();
    const res = await api().get('/api/bookings/me').set(bearer(me));
    expect(res.body.data).toEqual([]);
    expect(res.body.summary).toEqual({ totalBookings: 0, confirmedBookings: 0, cancelledBookings: 0, totalTickets: 0 });
  });

  it('requires authentication', async () => {
    expect((await api().get('/api/bookings/me')).status).toBe(401);
  });

  it('marks bookings of started events as not cancellable', async () => {
    const me = await createUser();
    const event = await createEvent();
    await book(me, event.id, { tickets: 1 }).expect(201);
    await prisma.event.update({ where: { id: event.id }, data: { dateTime: daysFromNow(-1) } });

    const res = await api().get('/api/bookings/me').set(bearer(me));
    expect(res.body.data[0]).toMatchObject({ status: 'CONFIRMED', canCancel: false });
  });
});

describe('GET /api/bookings/:id', () => {
  it('shows a booking to its owner and to admins, but not to other users', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent();
    const booked = await book(owner, event.id, { tickets: 1 });
    const url = `/api/bookings/${booked.body.data.id}`;

    expect((await api().get(url).set(bearer(owner))).status).toBe(200);
    expect((await api().get(url).set(bearer(admin))).status).toBe(200);
    expect((await api().get(url).set(bearer(stranger))).status).toBe(403);
    expect((await api().get('/api/bookings/missing').set(bearer(owner))).status).toBe(404);
  });
});

describe('Deleting events that have bookings', () => {
  it('refuses while confirmed bookings exist', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const customer = await createUser();
    const event = await createEvent();
    await book(customer, event.id, { tickets: 1 }).expect(201);

    const res = await api().delete(`/api/events/${event.id}`).set(bearer(admin));

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await prisma.event.count()).toBe(1);
  });

  it('deletes the event and its cancelled bookings once everything is cancelled', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const customer = await createUser();
    const event = await createEvent();
    const booked = await book(customer, event.id, { tickets: 2 });
    await api().post(`/api/bookings/${booked.body.data.id}/cancel`).set(bearer(customer)).expect(200);

    const res = await api().delete(`/api/events/${event.id}`).set(bearer(admin));

    expect(res.status).toBe(200);
    expect(await prisma.event.count()).toBe(0);
    expect(await prisma.booking.count()).toBe(0);
  });
});
