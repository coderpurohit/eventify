import { AlertCircle, Info } from 'lucide-react';
import type { ReactNode } from 'react';

export default function Alert({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' }) {
  const Icon = tone === 'error' ? AlertCircle : Info;
  const styles = tone === 'error' ? 'border-red-500/30 bg-red-500/10 text-red-200' : 'border-brand-500/30 bg-brand-500/10 text-brand-100';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
