import { ArrowLeft, Calendar, Clock, Hash, MapPin, Users } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import CategoryChip from '../components/CategoryChip';
import ErrorState from '../components/ErrorState';
import EventImage from '../components/EventImage';
import QuantitySelector from '../components/QuantitySelector';
import { Badge } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useFetch } from '../hooks/useFetch';
import { eventService } from '../services/eventService';
import type { EventItem } from '../types';
import { getAvailability } from '../utils/eventStatus';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised text-brand-300">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-ink-faint">{label}</p>
        <p className="mt-0.5 text-sm font-medium text-ink">{children}</p>
      </div>
    </div>
  );
}

function BookingPanel({ event }: { event: EventItem }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const availability = getAvailability(event);
  const [tickets, setTickets] = useState(1);
  const quantity = Math.min(tickets, Math.max(1, event.availableSeats));
  const total = Number(event.ticketPrice) * quantity;

  function bookNow() {
    const target = `/checkout/${event.id}?tickets=${quantity}`;
    if (!user) navigate('/login', { state: { from: target } });
    else navigate(target);
  }

  return (
    <aside id="book" className="card scroll-mt-24 p-5 lg:sticky lg:top-24">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-ink-soft">Price per ticket</span>
        <span className="text-2xl font-semibold tabular-nums text-ink">{formatCurrency(event.ticketPrice)}</span>
      </div>

      <div className="my-5 border-t border-line" />

      {availability.canBook ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink">Tickets</p>
              <p className="text-xs text-ink-faint">{event.availableSeats.toLocaleString('en-IN')} available</p>
            </div>
            <QuantitySelector value={quantity} max={event.availableSeats} onChange={setTickets} />
          </div>

          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between text-ink-soft">
              <dt>
                {formatCurrency(event.ticketPrice)} × {quantity}
              </dt>
              <dd className="tabular-nums">{formatCurrency(total)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold text-ink">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatCurrency(total)}</dd>
            </div>
          </dl>

          <button type="button" className="btn-primary btn-lg mt-5 w-full" onClick={bookNow}>
            Book Now
          </button>
          <p className="mt-3 text-center text-xs text-ink-faint">{user ? 'You can review your order before confirming.' : 'You’ll be asked to log in first.'}</p>
        </>
      ) : (
        <>
          <button type="button" className="btn-primary btn-lg w-full" disabled>
            {event.status === 'PAST' ? 'Booking closed' : 'Sold out'}
          </button>
          <p className="mt-3 text-center text-sm text-ink-soft">{availability.reason}</p>
          <Link to="/explore" className="btn-secondary mt-4 w-full">
            Browse other events
          </Link>
        </>
      )}
    </aside>
  );
}

export default function EventDetailsPage() {
  const { id = '' } = useParams();
  const { data: event, loading, error, reload } = useFetch(() => eventService.get(id), [id]);
  useDocumentTitle(event?.name ?? 'Event');

  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorState message={error} onRetry={reload} />
        <div className="mt-6 text-center">
          <Link to="/explore" className="btn-secondary">
            Back to events
          </Link>
        </div>
      </div>
    );
  }

  if (loading || !event) {
    return (
      <div className="container-page py-8" aria-busy="true">
        <div className="skeleton aspect-[21/9] w-full rounded-2xl" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <div className="skeleton h-9 w-3/4" />
            <div className="skeleton h-4 w-1/3" />
            <div className="skeleton h-32 w-full" />
          </div>
          <div className="skeleton h-72 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const availability = getAvailability(event);

  return (
    <div className="container-page py-6 sm:py-8">
      <Link to="/explore" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All events
      </Link>

      <div className="relative overflow-hidden rounded-2xl border border-line">
        <EventImage src={event.imageUrl} alt={`${event.name} banner`} category={event.category} className="aspect-[16/9] w-full sm:aspect-[21/9]" />
        <div className="absolute inset-0 bg-gradient-to-t from-canvas/80 via-transparent to-transparent" aria-hidden />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px] lg:gap-12">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CategoryChip category={event.category} />
            <Badge tone={availability.tone}>{availability.label}</Badge>
          </div>
          <h1 className="mt-4 text-3xl font-semibold leading-tight text-ink sm:text-4xl">{event.name}</h1>

          <div className="card mt-6 grid gap-5 p-5 sm:grid-cols-2">
            <Fact icon={<Calendar className="h-[18px] w-[18px]" />} label="Date">
              {formatDate(event.dateTime)}
            </Fact>
            <Fact icon={<Clock className="h-[18px] w-[18px]" />} label="Time">
              {formatTime(event.dateTime)}
            </Fact>
            <Fact icon={<MapPin className="h-[18px] w-[18px]" />} label="Venue">
              {event.venue}
            </Fact>
            <Fact icon={<Users className="h-[18px] w-[18px]" />} label="Available seats">
              {event.status === 'PAST' ? 'Event ended' : event.availableSeats.toLocaleString('en-IN')}
            </Fact>
            <Fact icon={<Hash className="h-[18px] w-[18px]" />} label="Event code">
              <span className="font-mono">{event.eventCode}</span>
            </Fact>
          </div>

          <section className="mt-8" aria-labelledby="about-heading">
            <h2 id="about-heading" className="text-lg font-semibold text-ink">
              About this event
            </h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-7 text-ink-soft">{event.description}</p>
          </section>
        </div>

        <BookingPanel event={event} />
      </div>
    </div>
  );
}
