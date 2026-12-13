import { ArrowLeft, Calendar, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Alert from '../components/Alert';
import ErrorState from '../components/ErrorState';
import EventImage from '../components/EventImage';
import Spinner, { PageSpinner } from '../components/Spinner';
import { useToast } from '../contexts/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useFetch } from '../hooks/useFetch';
import { getErrorMessage } from '../services/apiClient';
import { eventService } from '../services/eventService';
import { getAvailability } from '../utils/eventStatus';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

export default function CheckoutPage() {
  useDocumentTitle('Checkout');
  const { id = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: event, error, reload } = useFetch(() => eventService.get(id), [id]);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const requested = Math.trunc(Number(searchParams.get('tickets')));
  const tickets = Number.isFinite(requested) && requested >= 1 ? requested : 1;

  if (error) return <div className="container-page py-16"><ErrorState message={error} onRetry={reload} /></div>;
  if (!event) return <PageSpinner />;

  const availability = getAvailability(event);
  const tooMany = tickets > event.availableSeats;
  const canConfirm = availability.canBook && !tooMany;
  const subtotal = Number(event.ticketPrice) * tickets;

  async function confirmBooking() {
    setSubmitting(true);
    setBookingError(null);
    try {
      const booking = await eventService.book(id, tickets);
      toast.success('Booking confirmed. Enjoy the show!');
      navigate(`/booking-success/${booking.id}`, { replace: true });
    } catch (err) {
      setBookingError(getErrorMessage(err));
      setSubmitting(false);
      reload(); // seats may have changed: show the latest availability
    }
  }

  return (
    <div className="container-page max-w-4xl py-8">
      <Link to={`/events/${id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to event
      </Link>
      <h1 className="text-3xl font-semibold text-ink">Review your order</h1>
      <p className="mt-1.5 text-sm text-ink-soft">Check the details below, then confirm your booking.</p>

      <div className="mt-8 grid gap-6 md:grid-cols-[1fr_340px]">
        <section className="card overflow-hidden" aria-labelledby="event-heading">
          <EventImage src={event.imageUrl} alt="" category={event.category} className="aspect-[16/7] w-full" />
          <div className="p-5">
            <h2 id="event-heading" className="text-xl font-semibold text-ink">
              {event.name}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-soft">
              <li className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-ink-faint" aria-hidden />
                {formatDate(event.dateTime)} · {formatTime(event.dateTime)}
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-ink-faint" aria-hidden />
                {event.venue}
              </li>
            </ul>
            <p className="mt-4 text-xs text-ink-faint">
              Event code <span className="font-mono text-ink-soft">{event.eventCode}</span>
            </p>
          </div>
        </section>

        <section className="card h-fit p-5" aria-labelledby="summary-heading">
          <h2 id="summary-heading" className="text-base font-semibold text-ink">
            Order summary
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Price per ticket</dt>
              <dd className="tabular-nums text-ink">{formatCurrency(event.ticketPrice)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">Quantity</dt>
              <dd className="tabular-nums text-ink">
                {tickets} {tickets === 1 ? 'ticket' : 'tickets'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="tabular-nums text-ink">{formatCurrency(subtotal)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
              <dt className="text-ink">Total amount</dt>
              <dd className="tabular-nums text-ink">{formatCurrency(subtotal)}</dd>
            </div>
          </dl>

          <div className="mt-5 space-y-3">
            {!availability.canBook && <Alert>{availability.reason}</Alert>}
            {availability.canBook && tooMany && (
              <Alert>
                Only {event.availableSeats} {event.availableSeats === 1 ? 'seat is' : 'seats are'} left. Go back and choose fewer tickets.
              </Alert>
            )}
            {bookingError && <Alert>{bookingError}</Alert>}
          </div>

          <button type="button" className="btn-primary btn-lg mt-5 w-full" onClick={confirmBooking} disabled={!canConfirm || submitting}>
            {submitting && <Spinner className="h-4 w-4" label="Confirming" />}
            {submitting ? 'Confirming…' : 'Confirm Booking'}
          </button>
          <p className="mt-3 text-center text-xs text-ink-faint">No payment is collected. Your booking is confirmed instantly and can be cancelled until the event starts.</p>
        </section>
      </div>
    </div>
  );
}
