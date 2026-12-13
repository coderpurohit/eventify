import { getPasswordStrength } from '../utils/password';
import { cx } from '../utils/cx';

const BAR_COLORS = ['bg-line', 'bg-red-500', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-400'];

export default function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const { score, label } = getPasswordStrength(password);
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((segment) => (
          <span key={segment} className={cx('h-1 flex-1 rounded-full', segment <= score ? BAR_COLORS[score] : 'bg-line')} />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-ink-faint">
        Password strength: <span className="font-medium text-ink-soft">{label}</span>
      </p>
    </div>
  );
}
