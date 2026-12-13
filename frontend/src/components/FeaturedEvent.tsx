import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EventItem } from '../types';
import { formatCurrency, formatDate, formatTime } from '../utils/format';
import CategoryChip from './CategoryChip';
import EventImage from './EventImage';

export default function FeaturedEvent({ event }: { event: EventItem }) {
  return (
    <Link
      to={`/events/${event.id}`}
      className="card group relative block overflow-hidden transition duration-200 hover:border-brand-500/40"
      aria-label={`Featured event: ${event.name}`}
    >
      <EventImage src={event.imageUrl} alt="" category={event.category} className="aspect-[4/3] w-full transition duration-300 group-hover:scale-[1.02] sm:aspect-[16/11]" />
      <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/40 to-transparent" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 p-5">
        <div className="mb-2 flex items-center gap-2">
          <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-medium text-white">Featured</span>
          <CategoryChip category={event.category} />
        </div>
        <h2 className="line-clamp-2 text-xl font-semibold leading-snug text-white">{event.name}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4" aria-hidden />
            {formatDate(event.dateTime)} · {formatTime(event.dateTime)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4" aria-hidden />
            {event.venue}
          </span>
        </div>
        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-ink-soft">
            From <span className="text-lg font-semibold text-white">{formatCurrency(event.ticketPrice)}</span>
          </p>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-200">
            Get tickets <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
