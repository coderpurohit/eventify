import { CalendarDays, ExternalLink, LayoutDashboard, ListChecks, LogOut, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { useAuth } from '../contexts/AuthContext';
import { cx } from '../utils/cx';

const links = [
  { to: '/admin', label: 'Overview', Icon: LayoutDashboard, end: true },
  { to: '/admin/events', label: 'Manage Events', Icon: CalendarDays, end: false },
  { to: '/admin/bookings', label: 'Bookings', Icon: ListChecks, end: false },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-line px-5">
        <Logo to="/admin" />
        <span className="ml-2 rounded bg-brand-600/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-300">Admin</span>
      </div>
      <nav className="flex-1 space-y-1 p-3" aria-label="Admin">
        {links.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive ? 'bg-brand-600/15 text-brand-200' : 'text-ink-soft hover:bg-raised hover:text-ink',
              )
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
        <Link to="/explore" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-soft hover:bg-raised hover:text-ink">
          <ExternalLink className="h-[18px] w-[18px]" aria-hidden />
          View storefront
        </Link>
      </nav>
      <div className="border-t border-line p-3">
        <div className="mb-2 flex items-center gap-3 px-3 py-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
            {user?.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{user?.name}</p>
            <p className="truncate text-xs text-ink-faint">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-soft hover:bg-raised hover:text-ink"
        >
          <LogOut className="h-[18px] w-[18px]" aria-hidden />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-surface lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/70" onClick={() => setOpen(false)} aria-hidden />
          <aside className="relative h-full w-72 max-w-[85%] animate-fade-in border-r border-line bg-surface">{sidebar}</aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas/95 px-4 backdrop-blur-sm lg:hidden">
        <button type="button" onClick={() => setOpen((o) => !o)} className="rounded-lg p-2 text-ink-soft hover:bg-raised" aria-label={open ? 'Close menu' : 'Open menu'}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        <Logo to="/admin" />
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
