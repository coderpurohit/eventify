import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { toBookingDto, toEventDto } from '../utils/presenters';

const TREND_DAYS = 30;

interface TrendRow {
  date: string;
  bookings: number;
  revenue: number;
}

/**
 * Numbers for the admin dashboard.
 * Revenue and tickets sold only ever count CONFIRMED bookings: cancelled ones are refunded in spirit.
 */
export async function getDashboardStats() {
  const now = new Date();

  const [totalEvents, bookingCounts, confirmedTotals, trendRows, categoryRows, recentBookings, upcomingEvents] =
    await Promise.all([
      prisma.event.count(),
      prisma.booking.count(),
      prisma.booking.aggregate({
        where: { status: 'CONFIRMED' },
        _sum: { tickets: true, totalPrice: true },
        _count: { _all: true },
      }),
      // One row per day for the last 30 days (days without bookings show as zero).
      // Dates are compared in UTC to match how timestamps are stored.
      prisma.$queryRaw<TrendRow[]>(Prisma.sql`
        SELECT to_char(d.day, 'YYYY-MM-DD') AS "date",
               COALESCE(t.bookings, 0)::int AS "bookings",
               COALESCE(t.revenue, 0)::float8 AS "revenue"
        FROM generate_series(
               ((NOW() AT TIME ZONE 'UTC')::date - ${TREND_DAYS - 1}::int),
               (NOW() AT TIME ZONE 'UTC')::date,
               interval '1 day') AS d(day)
        LEFT JOIN (
          SELECT "bookedAt"::date AS day, COUNT(*) AS bookings, SUM("totalPrice") AS revenue
          FROM "Booking"
          WHERE "status" = 'CONFIRMED'
          GROUP BY 1
        ) t ON t.day = d.day::date
        ORDER BY d.day`),
      prisma.event.groupBy({ by: ['category'], orderBy: { category: 'asc' }, _count: { _all: true } }),
      prisma.booking.findMany({
        orderBy: { bookedAt: 'desc' },
        take: 6,
        include: {
          event: {
            select: { id: true, name: true, eventCode: true, venue: true, category: true, dateTime: true, imageUrl: true },
          },
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.event.findMany({ where: { dateTime: { gt: now } }, orderBy: { dateTime: 'asc' }, take: 5 }),
    ]);

  return {
    totals: {
      totalEvents,
      totalBookings: bookingCounts,
      confirmedBookings: confirmedTotals._count._all,
      ticketsSold: confirmedTotals._sum.tickets ?? 0,
      totalRevenue: (confirmedTotals._sum.totalPrice ?? new Prisma.Decimal(0)).toFixed(2),
    },
    trend: trendRows,
    categoryDistribution: categoryRows.map((row) => ({ category: row.category, events: row._count._all })),
    recentBookings: recentBookings.map((b) => toBookingDto(b)),
    upcomingEvents: upcomingEvents.map(toEventDto),
  };
}
