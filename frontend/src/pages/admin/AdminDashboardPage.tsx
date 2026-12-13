import { CalendarDays, IndianRupee, ListChecks, Ticket } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { BookingStatusBadge } from '../../components/StatusBadge';
import { PageSpinner } from '../../components/Spinner';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useFetch } from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import { CATEGORY_META } from '../../utils/categories';
import { formatCurrency, formatDateTime, formatNumber, formatShortDate } from '../../utils/format';

const AXIS = { stroke: '#7a7f90', fontSize: 12 };
const GRID = '#262a35';
const tooltipStyle = {
  contentStyle: { background: '#1b1e26', border: '1px solid #262a35', borderRadius: 8, fontSize: 12, color: '#e8e9ee' },
  labelStyle: { color: '#a4a8b6', marginBottom: 4 },
  itemStyle: { color: '#e8e9ee' },
  cursor: { stroke: '#3a3f4e' },
};
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

const dayLabel = (date: string) => formatShortDate(`${date}T00:00:00`);

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      <p className="mb-4 text-xs text-ink-faint">{subtitle}</p>
      <div className="h-64">{children}</div>
    </section>
  );
}

export default function AdminDashboardPage() {
  useDocumentTitle('Admin overview');
  const { data, loading, error, reload } = useFetch(() => adminService.stats(), []);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <PageSpinner />;

  const { totals, trend, categoryDistribution, recentBookings, upcomingEvents } = data;
  const pie = categoryDistribution.map((row) => ({ name: CATEGORY_META[row.category].plural, value: row.events, color: CATEGORY_META[row.category].color }));

  return (
    <>
      <PageHeader title="Overview" description="How Eventify is performing. Revenue counts confirmed bookings only." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total events" value={formatNumber(totals.totalEvents)} icon={CalendarDays} />
        <StatCard label="Total bookings" value={formatNumber(totals.totalBookings)} icon={ListChecks} hint={`${formatNumber(totals.confirmedBookings)} confirmed`} />
        <StatCard label="Tickets sold" value={formatNumber(totals.ticketsSold)} icon={Ticket} hint="Confirmed bookings only" />
        <StatCard label="Total revenue" value={formatCurrency(totals.totalRevenue)} icon={IndianRupee} hint="Confirmed bookings only" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <ChartCard title="Booking trends" subtitle="Confirmed bookings per day, last 30 days">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 5, right: 8, bottom: 0, left: -20 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="date" tickFormatter={dayLabel} tick={AXIS} tickLine={false} axisLine={false} minTickGap={32} />
              <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} labelFormatter={dayLabel} formatter={(value) => [Number(value), 'Bookings']} />
              <Line type="monotone" dataKey="bookings" stroke="#8b77fb" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Revenue trends" subtitle="Revenue per day from confirmed bookings, last 30 days">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 5, right: 8, bottom: 0, left: -10 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="date" tickFormatter={dayLabel} tick={AXIS} tickLine={false} axisLine={false} minTickGap={32} />
              <YAxis tickFormatter={(v: number) => `₹${compact.format(v)}`} tick={AXIS} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} labelFormatter={dayLabel} formatter={(value) => [formatCurrency(Number(value)), 'Revenue']} />
              <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#revenueFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_2fr]">
        <ChartCard title="Category distribution" subtitle="Events by category">
          {pie.length === 0 ? (
            <p className="flex h-full items-center justify-center text-sm text-ink-faint">No events yet</p>
          ) : (
            <div className="flex h-full flex-col">
              <div className="min-h-0 flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pie} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="none">
                      {pie.map((slice) => (
                        <Cell key={slice.name} fill={slice.color} />
                      ))}
                    </Pie>
                    <Tooltip {...tooltipStyle} cursor={false} formatter={(value, name) => [Number(value), String(name)]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-ink-soft">
                {pie.map((slice) => (
                  <li key={slice.name} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: slice.color }} aria-hidden />
                    {slice.name}
                    <span className="ml-auto tabular-nums text-ink">{slice.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 pb-3 pt-5">
            <h2 className="text-base font-semibold text-ink">Recent bookings</h2>
            <Link to="/admin/bookings" className="text-sm text-brand-300 hover:text-brand-200">
              View all
            </Link>
          </div>
          {recentBookings.length === 0 ? (
            <div className="p-5 pt-0">
              <EmptyState title="No bookings yet" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem]">
                <thead>
                  <tr className="border-y border-line">
                    <th className="table-head">Customer</th>
                    <th className="table-head">Event</th>
                    <th className="table-head text-right">Total</th>
                    <th className="table-head">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recentBookings.map((b) => (
                    <tr key={b.id}>
                      <td className="table-cell">
                        <p className="font-medium text-ink">{b.user?.name}</p>
                        <p className="text-xs text-ink-faint">{formatDateTime(b.bookedAt)}</p>
                      </td>
                      <td className="table-cell max-w-[14rem] truncate">{b.event.name}</td>
                      <td className="table-cell text-right tabular-nums text-ink">{formatCurrency(b.totalPrice)}</td>
                      <td className="table-cell">
                        <BookingStatusBadge status={b.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <h2 className="text-base font-semibold text-ink">Upcoming events</h2>
          <Link to="/admin/events" className="text-sm text-brand-300 hover:text-brand-200">
            Manage events
          </Link>
        </div>
        {upcomingEvents.length === 0 ? (
          <div className="p-5 pt-0">
            <EmptyState title="No upcoming events" description="Create an event to see it here." />
          </div>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {upcomingEvents.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <Link to={`/events/${event.id}`} className="block truncate text-sm font-medium text-ink hover:text-brand-200">
                    {event.name}
                  </Link>
                  <p className="text-xs text-ink-faint">
                    {formatDateTime(event.dateTime)} · {event.venue}
                  </p>
                </div>
                <p className="text-sm tabular-nums text-ink-soft">
                  <span className="font-medium text-ink">{formatNumber(event.availableSeats)}</span> seats left
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
