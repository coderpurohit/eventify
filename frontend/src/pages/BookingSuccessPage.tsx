import { Check, Copy, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import ErrorState from '../components/ErrorState';
import EventImage from '../components/EventImage';
import { PageSpinner } from '../components/Spinner';
import { BookingStatusBadge } from '../components/StatusBadge';
import { useToast } from '../contexts/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useFetch } from '../hooks/useFetch';
import { bookingService } from '../services/bookingService';
import { formatCurrency, formatDate, formatDateTime, formatTime } from '../utils/format';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

export default function BookingSuccessPage() {
  const { id = '' } = useParams();
  const toast = useToast();
  const { data: booking, error, reload } = useFetch(() => bookingService.get(id), [id]);
  useDocumentTitle(booking?.status === 'CANCELLED' ? 'Booking cancelled' : 'Booking confirmed');

  if (error) return <div className="container-page py-16"><ErrorState message={error} onRetry={reload} /></div>;
  if (!booking) return <PageSpinner />;

  const confirmed = booking.status === 'CONFIRMED';

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(booking!.bookingReference);
      toast.success('Booking reference copied');
    } catch {
      toast.error('Could not copy. Please select the reference and copy it manually.');
    }
  }

  return (
    <div className="container-page max-w-2xl py-10">
      <div className="text-center">
        <span
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${confirmed ? 'bg-emerald-500/15 text-emerald-400' : 'bg-raised text-ink-soft'}`}
        >
          {confirmed ? <Check className="h-8 w-8" strokeWidth={2.5} aria-hidden /> : <XCircle className="h-8 w-8" aria-hidden />}
        </span>
        <h1 className="mt-5 text-3xl font-semibold text-ink">{confirmed ? 'Booking confirmed' : 'Booking cancelled'}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          {confirmed ? 'Your tickets are booked. Keep your booking reference handy.' : 'This booking was cancelled and its tickets were released.'}
        </p>
      </div>

      {/* Ticket */}
      <div className="card mt-8 overflow-hidden">
        <div className="flex gap-4 p-5">
          <EventImage src={booking.event.imageUrl} alt="" category={booking.event.category} className="h-20 w-20 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-snug text-ink">{booking.event.name}</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {formatDate(booking.event.dateTime)} · {formatTime(booking.event.dateTime)}
            </p>
            <p className="truncate text-sm text-ink-soft">{booking.event.venue}</p>
          </div>
        </div>

        {/* Perforated edge */}
        <div className="relative my-1" aria-hidden>
          <div className="border-t-2 border-dashed border-line" />
          <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full border border-line bg-canvas" />
          <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full border border-line bg-canvas" />
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-raised px-4 py-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-faint">Booking reference</p>
              <p className="mt-0.5 font-mono text-xl font-semibold tracking-wider text-ink">{booking.bookingReference}</p>
            </div>
            <button type="button" onClick={copyReference} className="btn-secondary btn-sm" aria-label="Copy booking reference">
              <Copy className="h-4 w-4" aria-hidden /> Copy
            </button>
          </div>

          <dl className="mt-3 divide-y divide-line">
            <Row label="Status">
              <BookingStatusBadge status={booking.status} />
            </Row>
            <Row label="Tickets">{booking.tickets}</Row>
            <Row label="Price per ticket">{formatCurrency(booking.ticketPriceAtBooking)}</Row>
            <Row label="Total price">
              <span className="text-base font-semibold">{formatCurrency(booking.totalPrice)}</span>
            </Row>
            <Row label="Booked on">{formatDateTime(booking.bookedAt)}</Row>
            {booking.cancelledAt && <Row label="Cancelled on">{formatDateTime(booking.cancelledAt)}</Row>}
          </dl>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link to="/my-bookings" className="btn-primary btn-lg">
          View my bookings
        </Link>
        <Link to="/explore" className="btn-secondary btn-lg">
          Explore events
        </Link>
      </div>
    </div>
  );
}
