import { Link } from 'react-router-dom';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-line">
      <div className="container-page flex flex-col items-start justify-between gap-6 py-10 sm:flex-row sm:items-center">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-ink-soft">Concerts, conferences, sport and theatre. Book in seconds, cancel any time before the event starts.</p>
        </div>
        <nav aria-label="Footer" className="flex gap-6 text-sm text-ink-soft">
          <Link to="/explore" className="hover:text-ink">
            Explore events
          </Link>
          <Link to="/my-bookings" className="hover:text-ink">
            My bookings
          </Link>
          <Link to="/profile" className="hover:text-ink">
            Profile
          </Link>
        </nav>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-ink-faint">© {new Date().getFullYear()} Eventify</div>
    </footer>
  );
}
