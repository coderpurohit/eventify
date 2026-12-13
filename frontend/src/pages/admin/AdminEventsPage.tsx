import { Armchair, CalendarX, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AddSeatsModal from '../../components/AddSeatsModal';
import ConfirmDialog from '../../components/ConfirmDialog';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import PageHeader from '../../components/PageHeader';
import Pagination from '../../components/Pagination';
import { Badge } from '../../components/StatusBadge';
import { useToast } from '../../contexts/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useFetch } from '../../hooks/useFetch';
import { getErrorMessage } from '../../services/apiClient';
import { eventService } from '../../services/eventService';
import type { Category, EventItem, EventQueryParams } from '../../types';
import { CATEGORIES, CATEGORY_META } from '../../utils/categories';
import { cx } from '../../utils/cx';
import { formatCurrency, formatDate, formatTime } from '../../utils/format';
import { getAvailability } from '../../utils/eventStatus';

const PAGE_SIZE = 10;

export default function AdminEventsPage() {
  useDocumentTitle('Manage events');
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category | ''>('');
  const [scope, setScope] = useState<NonNullable<EventQueryParams['scope']>>('upcoming');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search.trim(), 350);

  const { data, loading, error, reload } = useFetch(
    () => eventService.list({ q: debouncedSearch, category, scope, page, limit: PAGE_SIZE, sortBy: 'date', order: scope === 'past' ? 'desc' : 'asc' }),
    [debouncedSearch, category, scope, page],
  );

  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await eventService.remove(deleteTarget.id);
      toast.success(`Deleted “${deleteTarget.name}”`);
      setDeleteTarget(null);
      // Step back a page if that was the last row on this page.
      if (data && data.items.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const events = data?.items ?? [];
  const meta = data?.meta;
  const filtersActive = !!(debouncedSearch || category || scope !== 'upcoming');

  const iconButton = 'rounded-lg p-2 text-ink-soft transition-colors hover:bg-raised hover:text-ink';

  return (
    <>
      <PageHeader
        title="Manage events"
        description="Create, edit and remove events, and add seats when demand is high."
        actions={
          <Link to="/admin/events/create" className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden /> Create event
          </Link>
        }
      />

      <div className="card mb-4 flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <label htmlFor="admin-event-search" className="sr-only">
            Search events
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <input
            id="admin-event-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, venue or event code"
            className="input pl-9"
          />
        </div>
        <label className="sr-only" htmlFor="admin-event-category">
          Category
        </label>
        <select
          id="admin-event-category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as Category | '');
            setPage(1);
          }}
          className="input md:w-44"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_META[c].plural}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="admin-event-scope">
          Show
        </label>
        <select
          id="admin-event-scope"
          value={scope}
          onChange={(e) => {
            setScope(e.target.value as typeof scope);
            setPage(1);
          }}
          className="input md:w-40"
        >
          <option value="upcoming">Upcoming</option>
          <option value="past">Past</option>
          <option value="all">All events</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[64rem]">
              <thead>
                <tr className="border-b border-line">
                  <th className="table-head">Event</th>
                  <th className="table-head">Code</th>
                  <th className="table-head">Category</th>
                  <th className="table-head">Venue</th>
                  <th className="table-head">Date</th>
                  <th className="table-head text-right">Price</th>
                  <th className="table-head text-right">Seats</th>
                  <th className="table-head">Status</th>
                  <th className="table-head text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={cx('divide-y divide-line transition-opacity', loading && 'opacity-60')}>
                {loading && !data
                  ? Array.from({ length: 6 }, (_, i) => (
                      <tr key={i} aria-hidden>
                        {Array.from({ length: 9 }, (_, j) => (
                          <td key={j} className="px-4 py-4">
                            <div className="skeleton h-4 w-full" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : events.map((event) => {
                      const availability = getAvailability(event);
                      return (
                        <tr key={event.id} className="hover:bg-raised/40">
                          <td className="table-cell max-w-[16rem]">
                            <p className="truncate font-medium text-ink">{event.name}</p>
                          </td>
                          <td className="table-cell font-mono text-xs">{event.eventCode}</td>
                          <td className="table-cell">{CATEGORY_META[event.category].label}</td>
                          <td className="table-cell max-w-[12rem] truncate">{event.venue}</td>
                          <td className="table-cell whitespace-nowrap">
                            {formatDate(event.dateTime)}
                            <span className="block text-xs text-ink-faint">{formatTime(event.dateTime)}</span>
                          </td>
                          <td className="table-cell text-right tabular-nums text-ink">{formatCurrency(event.ticketPrice)}</td>
                          <td className="table-cell text-right tabular-nums">{event.availableSeats.toLocaleString('en-IN')}</td>
                          <td className="table-cell">
                            <Badge tone={availability.tone}>{event.status === 'UPCOMING' ? (availability.tone === 'amber' ? 'Low seats' : 'Upcoming') : availability.label}</Badge>
                          </td>
                          <td className="table-cell">
                            <div className="flex justify-end gap-0.5">
                              <Link to={`/events/${event.id}`} className={iconButton} aria-label={`View details for ${event.name}`} title="View details">
                                <Eye className="h-4 w-4" />
                              </Link>
                              <Link to={`/admin/events/${event.id}/edit`} className={iconButton} aria-label={`Edit ${event.name}`} title="Edit">
                                <Pencil className="h-4 w-4" />
                              </Link>
                              <button
                                type="button"
                                className={cx(iconButton, event.status === 'PAST' && 'cursor-not-allowed opacity-40 hover:bg-transparent')}
                                disabled={event.status === 'PAST'}
                                onClick={() => setSeatsTarget(event)}
                                aria-label={`Add seats to ${event.name}`}
                                title={event.status === 'PAST' ? 'Past events cannot get more seats' : 'Add seats'}
                              >
                                <Armchair className="h-4 w-4" />
                              </button>
                              <button type="button" className={cx(iconButton, 'hover:text-red-400')} onClick={() => setDeleteTarget(event)} aria-label={`Delete ${event.name}`} title="Delete">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>

          {!loading && events.length === 0 && (
            <div className="p-6">
              <EmptyState
                icon={CalendarX}
                title={filtersActive ? 'No events match these filters' : 'No events yet'}
                description={filtersActive ? 'Try a different search or clear the filters.' : 'Create your first event to start selling tickets.'}
                action={
                  !filtersActive ? (
                    <Link to="/admin/events/create" className="btn-primary">
                      Create event
                    </Link>
                  ) : undefined
                }
              />
            </div>
          )}

          {meta && meta.total > 0 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row">
              <p className="text-xs text-ink-faint">
                Showing {(meta.page - 1) * meta.limit + 1}–{Math.min(meta.page * meta.limit, meta.total)} of {meta.total}
              </p>
              <Pagination page={meta.page} totalPages={meta.totalPages} onChange={setPage} />
            </div>
          )}
        </div>
      )}

      <AddSeatsModal
        event={seatsTarget}
        onClose={() => setSeatsTarget(null)}
        onUpdated={() => {
          setSeatsTarget(null);
          reload();
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this event?"
        confirmLabel="Delete event"
        cancelLabel="Cancel"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      >
        {deleteTarget && (
          <>
            <p>
              <strong className="text-ink">{deleteTarget.name}</strong> will be permanently removed.
            </p>
            <p className="mt-2">Events with confirmed bookings can’t be deleted. Customers would lose their tickets.</p>
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
