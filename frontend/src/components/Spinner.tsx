import { Loader2 } from 'lucide-react';

export default function Spinner({ label = 'Loading', className = 'h-5 w-5' }: { label?: string; className?: string }) {
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2 className={`animate-spin ${className}`} aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageSpinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-brand-300">
      <Spinner className="h-8 w-8" />
    </div>
  );
}
