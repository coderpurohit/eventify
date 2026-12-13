import { prisma } from '../src/config/db';
import { api, bearer, createEvent, createUser, daysFromNow, resetDatabase } from './helpers';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('Admin endpoints are protected', () => {
  it('rejects anonymous and non-admin callers', async () => {
    const user = await createUser();
    for (const path of ['/api/admin/stats', '/api/admin/bookings']) {
      expect((await api().get(path)).status).toBe(401);
      expect((await api().get(path).set(bearer(user))).status).toBe(403);
    }
  });
});

describe('GET /api/admin/stats', () => {
  it('counts revenue and tickets from confirmed bookings only', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const customer = await createUser();
    const concert = await createEvent({ category: 'CONCERT', ticketPrice: '100.00', availableSeats: 50 });
    const talk = await createEvent({ category: 'CONFERENCE', ticketPrice: '250.50', availableSeats: 50 });
    await createEvent({ category: 'CONCERT', dateTime: daysFromNow(-5) });

    await api().post(`/api/events/${concert.id}/book`).set(bearer(customer)).send({ tickets: 2 }).expect(201); // 200.00
    await api().post(`/api/events/${talk.id}/book`).set(bearer(customer)).send({ tickets: 1 }).expect(201); // 250.50
    const toCancel = await api().post(`/api/events/${talk.id}/book`).set(bearer(customer)).send({ tickets: 4 });
    await api().post(`/api/bookings/${toCancel.body.data.id}/cancel`).set(bearer(customer)).expect(200);

    const res = await api().get('/api/admin/stats').set(bearer(admin));

    expect(res.status).toBe(200);
    expect(res.body.data.totals).toEqual({
      totalEvents: 3,
      totalBookings: 3, // includes the cancelled one
      confirmedBookings: 2,
      ticketsSold: 3, // 2 + 1, cancelled tickets excluded
      totalRevenue: '450.50', // cancelled booking excluded
    });
    expect(res.body.data.categoryDistribution).toEqual(
      expect.arrayContaining([
        { category: 'CONCERT', events: 2 },
        { category: 'CONFERENCE', events: 1 },
      ]),
    );
    expect(res.body.data.trend).toHaveLength(30);
    const today = res.body.data.trend[29];
    expect(today).toMatchObject({ bookings: 2, revenue: 450.5 });
    expect(res.body.data.recentBookings).toHaveLength(3);
    expect(res.body.data.upcomingEvents).toHaveLength(2); // the past event is excluded
  });

  it('returns zeros for an empty system', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const res = await api().get('/api/admin/stats').set(bearer(admin));
    expect(res.body.data.totals).toMatchObject({ totalEvents: 0, ticketsSold: 0, totalRevenue: '0.00' });
  });
});

describe('GET /api/admin/bookings', () => {
  it('lists every customer’s bookings with customer details, searchable and filterable', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const asha = await createUser({ name: 'Asha Verma', email: 'asha@example.com' });
    const ravi = await createUser({ name: 'Ravi Kumar', email: 'ravi@example.com' });
    const event = await createEvent({ name: 'Harbour Gala' });
    const ashaBooking = await api().post(`/api/events/${event.id}/book`).set(bearer(asha)).send({ tickets: 1 });
    await api().post(`/api/events/${event.id}/book`).set(bearer(ravi)).send({ tickets: 2 }).expect(201);
    await api().post(`/api/bookings/${ashaBooking.body.data.id}/cancel`).set(bearer(asha)).expect(200);

    const all = await api().get('/api/admin/bookings').set(bearer(admin));
    expect(all.body.data).toHaveLength(2);
    expect(all.body.data[0].user).toMatchObject({ name: expect.any(String), email: expect.any(String) });
    expect(JSON.stringify(all.body)).not.toMatch(/passwordHash/);

    const byName = await api().get('/api/admin/bookings?q=ravi').set(bearer(admin));
    expect(byName.body.data).toHaveLength(1);
    expect(byName.body.data[0].user.email).toBe('ravi@example.com');

    const byReference = await api()
      .get('/api/admin/bookings')
      .query({ q: ashaBooking.body.data.bookingReference })
      .set(bearer(admin));
    expect(byReference.body.data).toHaveLength(1);

    const cancelled = await api().get('/api/admin/bookings?status=CANCELLED').set(bearer(admin));
    expect(cancelled.body.data).toHaveLength(1);
    expect(cancelled.body.meta.total).toBe(1);
  });
});
