import { prisma } from '../src/config/db';
import {
  api,
  bearer,
  createEvent,
  createUser,
  daysFromNow,
  resetDatabase,
  seatsOf,
  validEventPayload,
} from './helpers';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('Admin authorization on event management', () => {
  it('rejects anonymous requests with 401', async () => {
    const res = await api().post('/api/events').send(validEventPayload());
    expect(res.status).toBe(401);
  });

  it('rejects regular users with 403 on every admin endpoint', async () => {
    const user = await createUser();
    const event = await createEvent();

    const attempts = [
      api().post('/api/events').set(bearer(user)).send(validEventPayload()),
      api().put(`/api/events/${event.id}`).set(bearer(user)).send({ name: 'Hacked' }),
      api().delete(`/api/events/${event.id}`).set(bearer(user)),
      api().post(`/api/events/${event.id}/add-seats`).set(bearer(user)).send({ seats: 10 }),
    ];
    for (const res of await Promise.all(attempts)) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
    expect(await prisma.event.count()).toBe(1);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).name).toBe(event.name);
  });
});

describe('POST /api/events (create)', () => {
  it('creates an event as admin', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const payload = validEventPayload({ eventCode: 'rock-2027', ticketPrice: 1499.5 });

    const res = await api().post('/api/events').set(bearer(admin)).send(payload);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      eventCode: 'ROCK-2027', // normalised to upper case
      name: payload.name,
      category: 'CONFERENCE',
      ticketPrice: '1499.50', // money is returned as an exact decimal string
      availableSeats: 80,
      status: 'UPCOMING',
    });
    expect(await prisma.event.count()).toBe(1);
  });

  it('rejects a duplicate event code with 409, ignoring letter case', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    await createEvent({ eventCode: 'DUP-1' });

    const res = await api()
      .post('/api/events')
      .set(bearer(admin))
      .send(validEventPayload({ eventCode: 'dup-1' }));

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    expect(await prisma.event.count()).toBe(1);
  });

  it.each([
    ['a negative price', { ticketPrice: -5 }],
    ['a price with 3 decimals', { ticketPrice: 10.123 }],
    ['negative seats', { availableSeats: -1 }],
    ['fractional seats', { availableSeats: 2.5 }],
    ['an unknown category', { category: 'PARTY' }],
    ['a date in the past', { dateTime: daysFromNow(-1).toISOString() }],
    ['an invalid date', { dateTime: 'tomorrow-ish' }],
    ['a malformed image URL', { imageUrl: 'not a url' }],
    ['a too-short name', { name: 'Hi' }],
    ['an invalid event code', { eventCode: '!!' }],
  ])('rejects %s with 400', async (_label, override) => {
    const admin = await createUser({ role: 'ADMIN' });
    const res = await api().post('/api/events').set(bearer(admin)).send(validEventPayload(override));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.event.count()).toBe(0);
  });
});

describe('PUT /api/events/:id (update)', () => {
  it('updates only the provided fields and preserves the rest', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent({ name: 'Original', venue: 'Old Hall', ticketPrice: '100.00', availableSeats: 40 });

    const res = await api().put(`/api/events/${event.id}`).set(bearer(admin)).send({ name: 'Renamed', ticketPrice: 120 });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Renamed', ticketPrice: '120.00', venue: 'Old Hall', availableSeats: 40 });
  });

  it('cannot change the seat count (seats are only changed by bookings and add-seats)', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent({ availableSeats: 40 });

    const res = await api().put(`/api/events/${event.id}`).set(bearer(admin)).send({ name: 'Renamed', availableSeats: 9999 });

    expect(res.status).toBe(200);
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('rejects changing the code to one used by another event with 409', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    await createEvent({ eventCode: 'TAKEN' });
    const event = await createEvent({ eventCode: 'MINE' });

    const res = await api().put(`/api/events/${event.id}`).set(bearer(admin)).send({ eventCode: 'taken' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).eventCode).toBe('MINE');
  });

  it('allows an event to keep its own code', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent({ eventCode: 'MINE' });
    const res = await api().put(`/api/events/${event.id}`).set(bearer(admin)).send({ eventCode: 'MINE', name: 'Same code' });
    expect(res.status).toBe(200);
  });

  it('returns 404 for an unknown event and 400 for an empty update', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent();

    expect((await api().put('/api/events/unknown-id').set(bearer(admin)).send({ name: 'Anything' })).status).toBe(404);
    expect((await api().put(`/api/events/${event.id}`).set(bearer(admin)).send({})).status).toBe(400);
  });
});

describe('DELETE /api/events/:id', () => {
  it('deletes an event as admin', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent();

    const res = await api().delete(`/api/events/${event.id}`).set(bearer(admin));

    expect(res.status).toBe(200);
    expect(await prisma.event.count()).toBe(0);
    expect((await api().get(`/api/events/${event.id}`)).status).toBe(404);
  });

  it('returns 404 for an unknown event', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    expect((await api().delete('/api/events/unknown-id').set(bearer(admin))).status).toBe(404);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('adds seats to the current availability', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent({ availableSeats: 10 });

    const res = await api().post(`/api/events/${event.id}/add-seats`).set(bearer(admin)).send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.data.availableSeats).toBe(60);
    expect(await seatsOf(event.id)).toBe(60);
  });

  it('can reopen a sold-out event', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent({ availableSeats: 0 });
    const res = await api().post(`/api/events/${event.id}/add-seats`).set(bearer(admin)).send({ seats: 5 });
    expect(res.body.data.status).toBe('UPCOMING');
  });

  it.each([[0], [-5], [1.5], ['10'], [null]])('rejects seats = %p with 400 and leaves seats unchanged', async (seats) => {
    const admin = await createUser({ role: 'ADMIN' });
    const event = await createEvent({ availableSeats: 10 });

    const res = await api().post(`/api/events/${event.id}/add-seats`).set(bearer(admin)).send({ seats });

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('returns 404 for an unknown event', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    expect((await api().post('/api/events/unknown-id/add-seats').set(bearer(admin)).send({ seats: 5 })).status).toBe(404);
  });
});

describe('GET /api/events/:id', () => {
  it('returns one event with its derived status', async () => {
    const event = await createEvent({ availableSeats: 0 });
    const res = await api().get(`/api/events/${event.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: event.id, status: 'SOLD_OUT' });
  });

  it('returns 404 for an unknown id', async () => {
    expect((await api().get('/api/events/nope')).status).toBe(404);
  });
});

describe('GET /api/events (list of upcoming events)', () => {
  it('is public, shows only upcoming events and orders them by date', async () => {
    await createEvent({ name: 'Later', dateTime: daysFromNow(30) });
    await createEvent({ name: 'Past', dateTime: daysFromNow(-3) });
    await createEvent({ name: 'Sooner', dateTime: daysFromNow(2) });

    const res = await api().get('/api/events');

    expect(res.status).toBe(200);
    expect(res.body.data.map((e: { name: string }) => e.name)).toEqual(['Sooner', 'Later']);
    expect(res.body.meta).toMatchObject({ page: 1, total: 2, totalPages: 1 });
  });

  it('paginates', async () => {
    for (let i = 1; i <= 5; i++) await createEvent({ name: `Event ${i}`, dateTime: daysFromNow(i) });

    const page2 = await api().get('/api/events?limit=2&page=2');

    expect(page2.body.data.map((e: { name: string }) => e.name)).toEqual(['Event 3', 'Event 4']);
    expect(page2.body.meta).toMatchObject({ page: 2, limit: 2, total: 5, totalPages: 3 });
  });

  it('lets only admins include past events', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const user = await createUser();
    await createEvent({ name: 'Upcoming' });
    await createEvent({ name: 'Past', dateTime: daysFromNow(-3) });

    const anonymous = await api().get('/api/events?scope=all');
    const asUser = await api().get('/api/events?scope=all').set(bearer(user));
    const asAdmin = await api().get('/api/events?scope=all').set(bearer(admin));
    const adminPastOnly = await api().get('/api/events?scope=past').set(bearer(admin));

    expect(anonymous.body.meta.total).toBe(1);
    expect(asUser.body.meta.total).toBe(1);
    expect(asAdmin.body.meta.total).toBe(2);
    expect(adminPastOnly.body.data.map((e: { name: string }) => e.name)).toEqual(['Past']);
    expect(adminPastOnly.body.data[0].status).toBe('PAST');
  });
});

describe('GET /api/events/search (search and filters)', () => {
  const names = (res: { body: { data: { name: string }[] } }) => res.body.data.map((e) => e.name);

  beforeEach(async () => {
    await createEvent({ name: 'Rock Night', venue: 'Phoenix Arena', category: 'CONCERT', ticketPrice: '1500.00', dateTime: daysFromNow(5) });
    await createEvent({ name: 'Jazz Evening', venue: 'Blue Room', category: 'CONCERT', ticketPrice: '800.00', dateTime: daysFromNow(15) });
    await createEvent({ name: 'Dev Summit', venue: 'Phoenix Convention Hall', category: 'CONFERENCE', ticketPrice: '4000.00', dateTime: daysFromNow(25) });
    await createEvent({ name: 'Cup Final', venue: 'National Stadium', category: 'SPORTS', ticketPrice: '300.00', dateTime: daysFromNow(35) });
  });

  it('searches by name, ignoring case and matching part of a word', async () => {
    expect(names(await api().get('/api/events/search?name=rock'))).toEqual(['Rock Night']);
    expect(names(await api().get('/api/events/search?name=EVEN'))).toEqual(['Jazz Evening']);
  });

  it('searches by venue', async () => {
    expect(names(await api().get('/api/events/search?venue=phoenix'))).toEqual(['Rock Night', 'Dev Summit']);
  });

  it('searches name, venue and code together with q', async () => {
    expect(names(await api().get('/api/events/search?q=stadium'))).toEqual(['Cup Final']);
    expect(names(await api().get('/api/events/search?q=jazz'))).toEqual(['Jazz Evening']);
  });

  it('filters by category', async () => {
    expect(names(await api().get('/api/events/search?category=CONCERT'))).toEqual(['Rock Night', 'Jazz Evening']);
    expect(names(await api().get('/api/events/search?category=sports'))).toEqual(['Cup Final']);
  });

  it('filters by date range', async () => {
    const from = daysFromNow(10).toISOString();
    const to = daysFromNow(30).toISOString();
    const res = await api().get('/api/events/search').query({ dateFrom: from, dateTo: to });
    expect(names(res)).toEqual(['Jazz Evening', 'Dev Summit']);
  });

  it('filters by price range (inclusive)', async () => {
    expect(names(await api().get('/api/events/search?minPrice=800&maxPrice=1500'))).toEqual(['Rock Night', 'Jazz Evening']);
    expect(names(await api().get('/api/events/search?maxPrice=500'))).toEqual(['Cup Final']);
    expect(names(await api().get('/api/events/search?minPrice=3000'))).toEqual(['Dev Summit']);
  });

  it('combines filters', async () => {
    const res = await api().get('/api/events/search?category=CONCERT&maxPrice=1000&venue=blue');
    expect(names(res)).toEqual(['Jazz Evening']);
  });

  it('sorts by price in either direction', async () => {
    expect(names(await api().get('/api/events/search?sortBy=price&order=asc'))).toEqual([
      'Cup Final',
      'Jazz Evening',
      'Rock Night',
      'Dev Summit',
    ]);
    expect(names(await api().get('/api/events/search?sortBy=price&order=desc'))[0]).toBe('Dev Summit');
  });

  it('ignores blank filter values sent by a form', async () => {
    const res = await api().get('/api/events/search?name=&venue=&category=&minPrice=&maxPrice=');
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(4);
  });

  it('returns an empty list when nothing matches', async () => {
    const res = await api().get('/api/events/search?name=zzzz');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.total).toBe(0);
  });

  it('rejects invalid filters with 400', async () => {
    expect((await api().get('/api/events/search?minPrice=900&maxPrice=100')).status).toBe(400);
    expect((await api().get('/api/events/search?category=PARTY')).status).toBe(400);
    expect((await api().get('/api/events/search?minPrice=abc')).status).toBe(400);
    expect((await api().get('/api/events/search?page=0')).status).toBe(400);
  });
});
