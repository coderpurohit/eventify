import { cloneElement, isValidElement, useId } from 'react';
import type { ReactElement, ReactNode } from 'react';

interface Props {
  label: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
  children: ReactElement;
  /** Extra content shown to the right of the label (for example "Forgot password?"). */
  aside?: ReactNode;
}

/** Label + control + error message, wired together for screen readers (id, aria-invalid, aria-describedby). */
export default function Field({ label, error, hint, required, children, aside }: Props) {
  const id = useId();
  const messageId = `${id}-message`;
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? messageId : undefined,
      })
    : children;

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
          {required && (
            <span className="ml-0.5 text-brand-300" aria-hidden>
              *
            </span>
          )}
        </label>
        {aside}
      </div>
      {control}
      {error ? (
        <p id={messageId} role="alert" className="mt-1.5 text-xs text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-1.5 text-xs text-ink-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
