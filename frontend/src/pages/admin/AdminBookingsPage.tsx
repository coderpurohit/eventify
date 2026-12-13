import { Inbox, Search } from 'lucide-react';
import { useState } from 'react';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import PageHeader from '../../components/PageHeader';
import Pagination from '../../components/Pagination';
import { BookingStatusBadge } from '../../components/StatusBadge';
import { useDebounce } from '../../hooks/useDebounce';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useFetch } from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import type { BookingStatus } from '../../types';
import { cx } from '../../utils/cx';
import { formatCurrency, formatDateTime } from '../../utils/format';

const PAGE_SIZE = 10;

export default function AdminBookingsPage() {
  useDocumentTitle('Bookings');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search.trim(), 350);

  const { data, loading, error, reload } = useFetch(
    () => adminService.bookings({ q: debouncedSearch, status, page, limit: PAGE_SIZE }),
    [debouncedSearch, status, page],
  );

  const bookings = data?.items ?? [];
  const meta = data?.meta;

  return (
    <>
      <PageHeader title="Bookings" description="Every booking made by customers." />

      <div className="card mb-4 flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <label htmlFor="admin-booking-search" className="sr-only">
            Search bookings
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <input
            id="admin-booking-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by reference, customer or event"
            className="input pl-9"
          />
        </div>
        <label htmlFor="admin-booking-status" className="sr-only">
          Status
        </label>
        <select
          id="admin-booking-status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as BookingStatus | '');
            setPage(1);
          }}
          className="input md:w-44"
        >
          <option value="">All statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem]">
              <thead>
                <tr className="border-b border-line">
                  <th className="table-head">Reference</th>
                  <th className="table-head">Customer</th>
                  <th className="table-head">Event</th>
                  <th className="table-head text-right">Tickets</th>
                  <th className="table-head text-right">Total</th>
                  <th className="table-head">Booked on</th>
                  <th className="table-head">Status</th>
                </tr>
              </thead>
              <tbody className={cx('divide-y divide-line transition-opacity', loading && 'opacity-60')}>
                {loading && !data
                  ? Array.from({ length: 6 }, (_, i) => (
                      <tr key={i} aria-hidden>
                        {Array.from({ length: 7 }, (_, j) => (
                          <td key={j} className="px-4 py-4">
                            <div className="skeleton h-4 w-full" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : bookings.map((b) => (
                      <tr key={b.id} className="hover:bg-raised/40">
                        <td className="table-cell font-mono text-xs text-ink">{b.bookingReference}</td>
                        <td className="table-cell">
                          <p className="font-medium text-ink">{b.user?.name}</p>
                          <p className="text-xs text-ink-faint">{b.user?.email}</p>
                        </td>
                        <td className="table-cell max-w-[16rem]">
                          <p className="truncate text-ink">{b.event.name}</p>
                          <p className="truncate text-xs text-ink-faint">{b.event.eventCode}</p>
                        </td>
                        <td className="table-cell text-right tabular-nums">{b.tickets}</td>
                        <td className="table-cell text-right tabular-nums text-ink">{formatCurrency(b.totalPrice)}</td>
                        <td className="table-cell whitespace-nowrap">{formatDateTime(b.bookedAt)}</td>
                        <td className="table-cell">
                          <BookingStatusBadge status={b.status} />
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>

          {!loading && bookings.length === 0 && (
            <div className="p-6">
              <EmptyState icon={Inbox} title="No bookings found" description={search || status ? 'Try a different search or filter.' : 'Bookings will appear here once customers start booking.'} />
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
    </>
  );
}
