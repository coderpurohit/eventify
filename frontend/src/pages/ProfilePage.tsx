import { LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/format';

export default function ProfilePage() {
  useDocumentTitle('Profile');
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  const rows: [string, string][] = [
    ['Full name', user.name],
    ['Email address', user.email],
    ['Account role', isAdmin ? 'Administrator' : 'Customer'],
    ['Member since', formatDate(user.createdAt)],
  ];

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="text-3xl font-semibold text-ink">Profile</h1>

      <section className="card mt-6 overflow-hidden" aria-labelledby="profile-heading">
        <div className="flex items-center gap-4 border-b border-line p-6">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-600 text-2xl font-semibold text-white" aria-hidden>
            {user.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 id="profile-heading" className="truncate text-xl font-semibold text-ink">
              {user.name}
            </h2>
            <p className="truncate text-sm text-ink-soft">{user.email}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-2.5 py-0.5 text-xs font-medium text-brand-200">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              {isAdmin ? 'Administrator' : 'Customer'}
            </span>
          </div>
        </div>

        <h3 className="px-6 pt-5 text-sm font-semibold text-ink">Profile information</h3>
        <dl className="divide-y divide-line px-6 pb-2 pt-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:justify-between">
              <dt className="text-sm text-ink-soft">{label}</dt>
              <dd className="text-sm font-medium text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link to="/my-bookings" className="btn-secondary">
          View my bookings
        </Link>
        {isAdmin && (
          <Link to="/admin" className="btn-secondary">
            <LayoutDashboard className="h-4 w-4" aria-hidden /> Admin dashboard
          </Link>
        )}
        <button
          type="button"
          className="btn-secondary sm:ml-auto"
          onClick={() => {
            logout();
            navigate('/explore');
          }}
        >
          <LogOut className="h-4 w-4" aria-hidden /> Log out
        </button>
      </div>
    </div>
  );
}
