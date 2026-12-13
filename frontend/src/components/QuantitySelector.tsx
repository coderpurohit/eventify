import { Minus, Plus } from 'lucide-react';

interface Props {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export default function QuantitySelector({ value, max, onChange, disabled }: Props) {
  const clamp = (n: number) => Math.min(Math.max(1, n), Math.max(1, max));
  return (
    <div className="inline-flex items-center rounded-lg border border-line bg-raised" role="group" aria-label="Ticket quantity">
      <button
        type="button"
        className="flex h-11 w-11 items-center justify-center rounded-l-lg text-ink-soft hover:bg-[#222632] hover:text-ink disabled:opacity-40"
        onClick={() => onChange(clamp(value - 1))}
        disabled={disabled || value <= 1}
        aria-label="Decrease quantity"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(clamp(Math.trunc(Number(e.target.value)) || 1))}
        className="h-11 w-14 bg-transparent text-center text-base font-semibold tabular-nums text-ink focus:outline-none"
        aria-label="Number of tickets"
      />
      <button
        type="button"
        className="flex h-11 w-11 items-center justify-center rounded-r-lg text-ink-soft hover:bg-[#222632] hover:text-ink disabled:opacity-40"
        onClick={() => onChange(clamp(value + 1))}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
