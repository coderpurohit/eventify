import type { ReactNode } from 'react';
import type { Tone } from '../utils/eventStatus';
import { cx } from '../utils/cx';
import type { BookingStatus } from '../types';

const TONES: Record<Tone, string> = {
  green: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  red: 'border-red-500/30 bg-red-500/10 text-red-300',
  gray: 'border-line bg-raised text-ink-soft',
};

export function Badge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        TONES[tone],
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return status === 'CONFIRMED' ? <Badge tone="green">Confirmed</Badge> : <Badge tone="gray">Cancelled</Badge>;
}
