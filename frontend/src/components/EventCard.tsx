import { Calendar, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EventItem } from '../types';
import { formatCurrency, formatDate, formatTime } from '../utils/format';
import { getAvailability } from '../utils/eventStatus';
import { Badge } from './StatusBadge';
import CategoryChip from './CategoryChip';
import EventImage from './EventImage';

export default function EventCard({ event }: { event: EventItem }) {
  const availability = getAvailability(event);

  return (
    <article className="card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:border-brand-500/40">
      <Link to={`/events/${event.id}`} className="relative block overflow-hidden" aria-label={`View details for ${event.name}`}>
        <EventImage
          src={event.imageUrl}
          alt=""
          category={event.category}
          className="aspect-[16/10] w-full transition duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface/70 via-transparent to-transparent" aria-hidden />
        <div className="absolute left-3 top-3">
          <CategoryChip category={event.category} />
        </div>
        <div className="absolute right-3 top-3">
          <Badge tone={availability.tone} className="bg-canvas/80">
            {availability.label}
          </Badge>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 min-h-[2.75rem] text-base font-semibold leading-snug text-ink">
          <Link to={`/events/${event.id}`} className="hover:text-brand-200">
            {event.name}
          </Link>
        </h3>

        <ul className="mt-3 space-y-1.5 text-sm text-ink-soft">
          <li className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden />
            <span>
              {formatDate(event.dateTime)} · {formatTime(event.dateTime)}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden />
            <span className="truncate">{event.venue}</span>
          </li>
          <li className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden />
            <span>{event.status === 'PAST' ? 'Event ended' : `${event.availableSeats.toLocaleString('en-IN')} seats available`}</span>
          </li>
        </ul>

        <div className="mt-auto pt-4">
          <div className="mb-3 flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-xs uppercase tracking-wide text-ink-faint">Per ticket</span>
            <span className="text-lg font-semibold tabular-nums text-ink">{formatCurrency(event.ticketPrice)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link to={`/events/${event.id}`} className="btn-secondary btn-sm">
              View Details
            </Link>
            {availability.canBook ? (
              <Link to={`/events/${event.id}#book`} className="btn-primary btn-sm">
                Book Tickets
              </Link>
            ) : (
              <button type="button" disabled className="btn-primary btn-sm" title={availability.reason ?? undefined}>
                {event.status === 'PAST' ? 'Ended' : 'Sold Out'}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
