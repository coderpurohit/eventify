import { CalendarX, CheckCircle2, ListChecks, Ticket, XCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import EventImage from '../components/EventImage';
import Pagination from '../components/Pagination';
import { BookingStatusBadge } from '../components/StatusBadge';
import { useToast } from '../contexts/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useFetch } from '../hooks/useFetch';
import { getErrorMessage } from '../services/apiClient';
import { bookingService } from '../services/bookingService';
import type { Booking, BookingStatus } from '../types';
import { cx } from '../utils/cx';
import { formatCurrency, formatDate, formatDateTime, formatTime } from '../utils/format';

const PAGE_SIZE = 6;
const TABS: { value: BookingStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function SummaryTile({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600/15 text-brand-300">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div>
        <p className="text-2xl font-semibold tabular-nums leading-none text-ink">{value}</p>
        <p className="mt-1.5 text-xs text-ink-soft">{label}</p>
      </div>
    </div>
  );
}

function BookingRow({ booking, onCancel }: { booking: Booking; onCancel: (booking: Booking) => void }) {
  const started = new Date(booking.event.dateTime).getTime() <= Date.now();
  return (
    <article className={cx('card overflow-hidden', booking.status === 'CANCELLED' && 'opacity-80')}>
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
        <EventImage src={booking.event.imageUrl} alt="" category={booking.event.category} className="h-36 w-full shrink-0 rounded-lg sm:h-24 sm:w-32" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={booking.status} />
            <span className="font-mono text-xs text-ink-faint">{booking.bookingReference}</span>
          </div>
          <h3 className="mt-1.5 truncate text-base font-semibold text-ink">{booking.event.name}</h3>
          <p className="mt-0.5 text-sm text-ink-soft">
            {formatDate(booking.event.dateTime)} · {formatTime(booking.event.dateTime)}
          </p>
          <p className="truncate text-sm text-ink-soft">{booking.event.venue}</p>
        </div>

        <dl className="grid grid-cols-3 gap-4 text-sm sm:w-72 sm:grid-cols-1 sm:gap-1.5">
          <div className="flex flex-col sm:flex-row sm:justify-between">
            <dt className="text-ink-faint">Tickets</dt>
            <dd className="font-medium tabular-nums text-ink">{booking.tickets}</dd>
          </div>
          <div className="flex flex-col sm:flex-row sm:justify-between">
            <dt className="text-ink-faint">Total</dt>
            <dd className="font-semibold tabular-nums text-ink">{formatCurrency(booking.totalPrice)}</dd>
          </div>
          <div className="flex flex-col sm:flex-row sm:justify-between">
            <dt className="text-ink-faint">Booked</dt>
            <dd className="text-ink-soft">{formatDateTime(booking.bookedAt)}</dd>
          </div>
        </dl>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line bg-canvas/40 px-4 py-3">
        <p className="text-xs text-ink-faint">
          {booking.status === 'CANCELLED' ? 'Cancelled — tickets were released' : started ? 'This event has started — cancellation is closed' : 'Free cancellation until the event starts'}
        </p>
        <div className="flex gap-2">
          <Link to={`/booking-success/${booking.id}`} className="btn-secondary btn-sm">
            View details
          </Link>
          {booking.canCancel && (
            <button type="button" className="btn-sm btn rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10" onClick={() => onCancel(booking)}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function MyBookingsPage() {
  useDocumentTitle('My bookings');
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = (searchParams.get('status') ?? '') as BookingStatus | '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const { data, loading, error, reload } = useFetch(() => bookingService.mine({ status, page, limit: PAGE_SIZE }), [status, page]);
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  function update(next: { status?: string; page?: number }) {
    const params = new URLSearchParams(searchParams);
    if (next.status !== undefined) {
      if (next.status) params.set('status', next.status);
      else params.delete('status');
      params.delete('page');
    }
    if (next.page !== undefined) {
      if (next.page > 1) params.set('page', String(next.page));
      else params.delete('page');
    }
    setSearchParams(params);
  }

  async function confirmCancel() {
    if (!toCancel) return;
    setCancelling(true);
    try {
      await bookingService.cancel(toCancel.id);
      toast.success(`Booking ${toCancel.bookingReference} cancelled. ${toCancel.tickets} ${toCancel.tickets === 1 ? 'ticket was' : 'tickets were'} released.`);
      setToCancel(null);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setToCancel(null);
      reload(); // the booking may have changed state meanwhile
    } finally {
      setCancelling(false);
    }
  }

  const summary = data?.summary;
  const bookings = data?.items ?? [];

  return (
    <div className="container-page py-8">
      <h1 className="text-3xl font-semibold text-ink">My bookings</h1>
      <p className="mt-1.5 text-sm text-ink-soft">Everything you’ve booked, in one place.</p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile label="Total bookings" value={summary?.totalBookings ?? 0} icon={ListChecks} />
        <SummaryTile label="Confirmed bookings" value={summary?.confirmedBookings ?? 0} icon={CheckCircle2} />
        <SummaryTile label="Cancelled bookings" value={summary?.cancelledBookings ?? 0} icon={XCircle} />
        <SummaryTile label="Tickets purchased" value={summary?.totalTickets ?? 0} icon={Ticket} />
      </div>

      <div className="mt-8 flex gap-1.5" role="group" aria-label="Filter bookings by status">
        {TABS.map((tab) => (
          <button
            key={tab.label}
            type="button"
            aria-pressed={status === tab.value}
            onClick={() => update({ status: tab.value })}
            className={cx(
              'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
              status === tab.value ? 'border-brand-500 bg-brand-600 text-white' : 'border-line bg-surface text-ink-soft hover:text-ink',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <div className="space-y-4" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-40 w-full rounded-xl" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title={status ? `No ${status.toLowerCase()} bookings` : 'No bookings yet'}
            description={status ? 'Try another filter to see the rest of your bookings.' : 'When you book tickets, they will show up here.'}
            action={
              !status ? (
                <Link to="/explore" className="btn-primary">
                  Explore events
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className={cx('space-y-4 transition-opacity', loading && 'opacity-60')}>
            {bookings.map((booking) => (
              <BookingRow key={booking.id} booking={booking} onCancel={setToCancel} />
            ))}
          </div>
        )}
      </div>

      {data && data.meta.totalPages > 1 && (
        <div className="mt-8">
          <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onChange={(p) => update({ page: p })} />
        </div>
      )}

      <ConfirmDialog
        open={toCancel !== null}
        title="Cancel this booking?"
        confirmLabel="Yes, cancel booking"
        loading={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setToCancel(null)}
      >
        {toCancel && (
          <>
            <p>
              You are about to cancel <strong className="text-ink">{toCancel.event.name}</strong> ({toCancel.tickets} {toCancel.tickets === 1 ? 'ticket' : 'tickets'},{' '}
              {formatCurrency(toCancel.totalPrice)}).
            </p>
            <p className="mt-2">Your tickets will be released and this can’t be undone.</p>
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}
