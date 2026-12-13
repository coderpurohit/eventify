import { ChevronDown, LayoutDashboard, ListChecks, LogOut, Menu, Search, User as UserIcon, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { cx } from '../utils/cx';
import Logo from './Logo';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cx('rounded-lg px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-raised text-ink' : 'text-ink-soft hover:text-ink');

function SearchBox({ onDone, className }: { onDone?: () => void; className?: string }) {
  const navigate = useNavigate();
  const [text, setText] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const query = text.trim();
    navigate(query ? `/explore?q=${encodeURIComponent(query)}` : '/explore');
    setText('');
    onDone?.();
  }

  return (
    <form onSubmit={submit} role="search" className={className}>
      <label htmlFor="nav-search" className="sr-only">
        Search events
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
        <input
          id="nav-search"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search events or venues"
          className="input py-2 pl-9"
        />
      </div>
    </form>
  );
}

function ProfileMenu() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;
  const item = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink-soft hover:bg-raised hover:text-ink';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-line bg-raised py-1 pl-1 pr-2.5 hover:border-ink-faint/50"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open profile menu"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
          {user.name.charAt(0).toUpperCase()}
        </span>
        <ChevronDown className={cx('h-4 w-4 text-ink-faint transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-60 animate-fade-in rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          <div className="border-b border-line px-3 pb-2.5 pt-2">
            <p className="truncate text-sm font-medium text-ink">{user.name}</p>
            <p className="truncate text-xs text-ink-faint">{user.email}</p>
          </div>
          <div className="pt-1.5">
            <Link to="/profile" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <UserIcon className="h-4 w-4" aria-hidden /> Profile
            </Link>
            <Link to="/my-bookings" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <ListChecks className="h-4 w-4" aria-hidden /> My Bookings
            </Link>
            {isAdmin && (
              <Link to="/admin" role="menuitem" className={item} onClick={() => setOpen(false)}>
                <LayoutDashboard className="h-4 w-4" aria-hidden /> Admin dashboard
              </Link>
            )}
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                logout();
                navigate('/explore');
              }}
            >
              <LogOut className="h-4 w-4" aria-hidden /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Close the mobile menu whenever the page changes.
  useEffect(() => setMobileOpen(false), [location.pathname, location.search]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-sm">
      <div className="container-page flex h-16 items-center gap-4">
        <Logo />
        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Main">
          <NavLink to="/explore" className={navLinkClass}>
            Explore
          </NavLink>
          {user && (
            <NavLink to="/my-bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
          )}
        </nav>

        <div className="ml-auto hidden w-full max-w-xs md:block">
          <SearchBox />
        </div>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {user ? (
            <div className="hidden md:block">
              <ProfileMenu />
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link to="/login" className="btn-ghost">
                Log in
              </Link>
              <Link to="/register" className="btn-primary">
                Sign up
              </Link>
            </div>
          )}
          <button
            type="button"
            className="rounded-lg p-2 text-ink-soft hover:bg-raised hover:text-ink md:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="mobile-menu" className="animate-fade-in border-t border-line bg-canvas md:hidden">
          <div className="container-page space-y-3 py-4">
            <SearchBox onDone={() => setMobileOpen(false)} />
            <nav className="flex flex-col gap-1" aria-label="Mobile">
              <NavLink to="/explore" className={navLinkClass}>
                Explore
              </NavLink>
              {user && (
                <>
                  <NavLink to="/my-bookings" className={navLinkClass}>
                    My Bookings
                  </NavLink>
                  <NavLink to="/profile" className={navLinkClass}>
                    Profile
                  </NavLink>
                  {isAdmin && (
                    <NavLink to="/admin" className={navLinkClass}>
                      Admin dashboard
                    </NavLink>
                  )}
                </>
              )}
            </nav>
            {user ? (
              <button
                type="button"
                className="btn-secondary w-full"
                onClick={() => {
                  logout();
                  navigate('/explore');
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden /> Log out
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" className="btn-secondary">
                  Log in
                </Link>
                <Link to="/register" className="btn-primary">
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
