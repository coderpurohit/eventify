import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-sm font-medium text-brand-300">404</p>
      <h1 className="mt-2 text-3xl font-semibold text-ink">We couldn’t find that page</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-soft">The link may be broken or the page may have moved.</p>
      <Link to="/explore" className="btn-primary mt-6">
        Back to events
      </Link>
    </div>
  );
}
