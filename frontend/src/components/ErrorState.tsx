import { AlertCircle } from 'lucide-react';

export default function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border border-red-500/30 bg-red-500/5 px-6 py-12 text-center">
      <AlertCircle className="mb-3 h-8 w-8 text-red-400" aria-hidden />
      <h3 className="text-base font-semibold text-ink">We couldn’t load this</h3>
      <p className="mt-1.5 max-w-sm text-sm text-ink-soft">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary btn-sm mt-5">
          Try again
        </button>
      )}
    </div>
  );
}
