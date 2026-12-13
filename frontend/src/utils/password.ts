export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
}

/** Simple, explainable strength meter: length, mixed case, digits, symbols. */
export function getPasswordStrength(password: string): PasswordStrength {
  if (password.length === 0) return { score: 0, label: 'Too short' };
  if (password.length < 8) return { score: 1, label: 'Too short' };
  let points = 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
  if (/\d/.test(password)) points++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) points++;
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'] as const;
  return { score: points as 1 | 2 | 3 | 4, label: labels[points] };
}

/** Mirrors the server rule: 8+ characters with at least one letter and one number. */
export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Za-z]/.test(password)) return 'Password must contain at least one letter';
  if (!/\d/.test(password)) return 'Password must contain at least one number';
  return null;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
