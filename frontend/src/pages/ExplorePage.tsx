import { Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import EventCard from '../components/EventCard';
import EventCardSkeleton from '../components/EventCardSkeleton';
import FeaturedEvent from '../components/FeaturedEvent';
import Field from '../components/Field';
import Pagination from '../components/Pagination';
import { useDebouncedParam } from '../hooks/useDebouncedParam';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useFetch } from '../hooks/useFetch';
import { eventService } from '../services/eventService';
import type { Category, EventQueryParams } from '../types';
import { CATEGORIES, CATEGORY_META } from '../utils/categories';
import { cx } from '../utils/cx';
import { endOfDayIso, startOfDayIso } from '../utils/format';

const PAGE_SIZE = 9;

const SORT_OPTIONS = {
  date_asc: { label: 'Date: soonest first', sortBy: 'date', order: 'asc' },
  date_desc: { label: 'Date: latest first', sortBy: 'date', order: 'desc' },
  price_asc: { label: 'Price: low to high', sortBy: 'price', order: 'asc' },
  price_desc: { label: 'Price: high to low', sortBy: 'price', order: 'desc' },
} as const;
type SortKey = keyof typeof SORT_OPTIONS;

export default function ExplorePage() {
  useDocumentTitle('Explore events');
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchText, setSearchText] = useDebouncedParam('q');
  const [venue, setVenue] = useDebouncedParam('venue');
  const [minPrice, setMinPrice] = useDebouncedParam('minPrice');
  const [maxPrice, setMaxPrice] = useDebouncedParam('maxPrice');

  const rawCategory = searchParams.get('category') ?? '';
  const category = (CATEGORIES.includes(rawCategory as Category) ? rawCategory : '') as Category | '';
  const dateFrom = searchParams.get('dateFrom') ?? '';
  const dateTo = searchParams.get('dateTo') ?? '';
  const onlyAvailable = searchParams.get('available') === '1';
  const sortKey = (searchParams.get('sort') && searchParams.get('sort')! in SORT_OPTIONS ? searchParams.get('sort') : 'date_asc') as SortKey;
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const activeFilterCount = [searchParams.get('venue'), dateFrom, dateTo, searchParams.get('minPrice'), searchParams.get('maxPrice'), onlyAvailable ? '1' : '', sortKey !== 'date_asc' ? '1' : ''].filter(Boolean).length;
  const [showFilters, setShowFilters] = useState(activeFilterCount > 0);

  function setParam(key: string, value: string) {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: key !== 'category' && key !== 'page' },
    );
  }

  function clearFilters() {
    setSearchParams((previous) => {
      const next = new URLSearchParams();
      const q = previous.get('q');
      const cat = previous.get('category');
      if (q) next.set('q', q);
      if (cat) next.set('category', cat);
      return next;
    });
    setVenue('');
    setMinPrice('');
    setMaxPrice('');
  }

  const query = searchParams.toString();
  const params = useMemo<EventQueryParams>(
    () => ({
      q: searchParams.get('q') ?? '',
      category,
      venue: searchParams.get('venue') ?? '',
      dateFrom: dateFrom ? startOfDayIso(dateFrom) : '',
      dateTo: dateTo ? endOfDayIso(dateTo) : '',
      minPrice: searchParams.get('minPrice') ?? '',
      maxPrice: searchParams.get('maxPrice') ?? '',
      availability: onlyAvailable ? 'available' : '',
      sortBy: SORT_OPTIONS[sortKey].sortBy,
      order: SORT_OPTIONS[sortKey].order,
      page,
      limit: PAGE_SIZE,
    }),
    // `query` is the serialised form of every URL parameter used above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query],
  );

  const results = useFetch(() => eventService.list(params), [query]);
  const featured = useFetch(() => eventService.list({ availability: 'available', sortBy: 'date', order: 'asc', limit: 1 }), []);
  const featuredEvent = featured.data?.items[0];

  const meta = results.data?.meta;
  const events = results.data?.items ?? [];
  const hasAnyFilter = !!(searchParams.get('q') || category || activeFilterCount > 0);

  return (
    <>
      {/* Hero */}
      <section className="relative border-b border-line">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_20%_0%,rgba(99,64,230,0.18),transparent)]" aria-hidden />
        <div className="container-page relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-sm font-medium text-brand-300">Concerts · Conferences · Sports · Theatre</p>
            <h1 className="mt-3 max-w-xl text-4xl font-semibold leading-[1.1] text-ink sm:text-5xl">Find Your Next Unforgettable Experience.</h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-soft">
              Browse live events near you, pick your tickets and book in a few clicks. Plans change, so you can cancel any time before the event starts.
            </p>
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="mt-8 flex max-w-xl items-center gap-2 rounded-xl border border-line bg-surface p-1.5 shadow-card focus-within:border-brand-400"
            >
              <Search className="ml-3 h-5 w-5 shrink-0 text-ink-faint" aria-hidden />
              <label htmlFor="hero-search" className="sr-only">
                Search events by name
              </label>
              <input
                id="hero-search"
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search by event, venue or code"
                className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
              />
              <button type="submit" className="btn-primary">
                Search
              </button>
            </form>
          </div>
          <div className="min-h-[16rem]">
            {featured.loading && !featuredEvent ? <div className="skeleton aspect-[16/11] w-full rounded-xl" aria-hidden /> : featuredEvent ? <FeaturedEvent event={featuredEvent} /> : null}
          </div>
        </div>
      </section>

      {/* Results */}
      <section id="events" className="container-page scroll-mt-20 py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by category">
            {(['', ...CATEGORIES] as (Category | '')[]).map((value) => {
              const active = category === value;
              return (
                <button
                  key={value || 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setParam('category', value)}
                  className={cx(
                    'whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                    active ? 'border-brand-500 bg-brand-600 text-white' : 'border-line bg-surface text-ink-soft hover:border-ink-faint/60 hover:text-ink',
                  )}
                >
                  {value ? CATEGORY_META[value].plural : 'All'}
                </button>
              );
            })}
          </div>
          <button type="button" className="btn-secondary" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters} aria-controls="filter-panel">
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            Filters
            {activeFilterCount > 0 && <span className="ml-0.5 rounded-full bg-brand-600 px-1.5 text-xs text-white">{activeFilterCount}</span>}
          </button>
        </div>

        {showFilters && (
          <div id="filter-panel" className="card mt-4 animate-fade-in p-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Venue">
                <input type="text" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. Phoenix Arena" className="input" />
              </Field>
              <Field label="From date">
                <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setParam('dateFrom', e.target.value)} className="input" />
              </Field>
              <Field label="To date">
                <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setParam('dateTo', e.target.value)} className="input" />
              </Field>
              <Field label="Sort by">
                <select value={sortKey} onChange={(e) => setParam('sort', e.target.value === 'date_asc' ? '' : e.target.value)} className="input">
                  {(Object.keys(SORT_OPTIONS) as SortKey[]).map((key) => (
                    <option key={key} value={key}>
                      {SORT_OPTIONS[key].label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Minimum price (₹)">
                <input type="number" inputMode="decimal" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="0" className="input" />
              </Field>
              <Field label="Maximum price (₹)">
                <input type="number" inputMode="decimal" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any" className="input" />
              </Field>
              <div className="flex items-end pb-2.5 sm:col-span-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                  <input type="checkbox" checked={onlyAvailable} onChange={(e) => setParam('available', e.target.checked ? '1' : '')} className="h-4 w-4 rounded border-line bg-raised accent-brand-500" />
                  Hide sold-out events
                </label>
              </div>
            </div>
            {activeFilterCount > 0 && (
              <div className="mt-4 border-t border-line pt-4">
                <button type="button" className="btn-ghost btn-sm" onClick={clearFilters}>
                  <X className="h-4 w-4" aria-hidden /> Clear filters
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mb-5 mt-8 flex items-baseline justify-between">
          <h2 className="text-xl font-semibold text-ink">
            {category ? CATEGORY_META[category].plural : 'All upcoming events'}
          </h2>
          {meta && !results.error && (
            <p className="text-sm text-ink-soft" aria-live="polite">
              {meta.total} {meta.total === 1 ? 'event' : 'events'}
            </p>
          )}
        </div>

        {results.error ? (
          <ErrorState message={results.error} onRetry={results.reload} />
        ) : results.loading && !results.data ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <EventCardSkeleton key={i} />
            ))}
          </div>
        ) : events.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No events match your search"
            description={hasAnyFilter ? 'Try a different keyword, widen the price range or clear the filters.' : 'New events are added regularly. Please check back soon.'}
            action={
              hasAnyFilter ? (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setSearchParams(new URLSearchParams());
                    setSearchText('');
                    setVenue('');
                    setMinPrice('');
                    setMaxPrice('');
                  }}
                >
                  Reset search
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className={cx('grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3', results.loading && 'opacity-60')}>
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="mt-10">
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              onChange={(next) => {
                setParam('page', next === 1 ? '' : String(next));
                document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />
          </div>
        )}
      </section>
    </>
  );
}
