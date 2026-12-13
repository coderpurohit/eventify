import { Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Logo({ to = '/explore', size = 'md' }: { to?: string; size?: 'md' | 'lg' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 rounded-lg" aria-label="Eventify home">
      <span
        className={`flex items-center justify-center rounded-lg bg-brand-600 text-white ${size === 'lg' ? 'h-10 w-10' : 'h-8 w-8'}`}
      >
        <Ticket className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} aria-hidden />
      </span>
      <span className={`font-semibold tracking-tight text-ink ${size === 'lg' ? 'text-2xl' : 'text-lg'}`}>Eventify</span>
    </Link>
  );
}
