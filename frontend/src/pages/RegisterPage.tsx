import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert';
import Field from '../components/Field';
import PasswordInput from '../components/PasswordInput';
import PasswordStrength from '../components/PasswordStrength';
import Spinner from '../components/Spinner';
import { useAuth } from '../contexts/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ApiError, getErrorMessage } from '../services/apiClient';
import { EMAIL_PATTERN, validatePassword } from '../utils/password';

type FieldErrors = Partial<Record<'name' | 'email' | 'password' | 'confirm', string>>;

export default function RegisterPage() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdName, setCreatedName] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next: FieldErrors = {};
    if (name.trim().length < 2) next.name = 'Enter your full name';
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Enter a valid email address';
    const passwordProblem = validatePassword(password);
    if (passwordProblem) next.password = passwordProblem;
    if (confirm !== password) next.confirm = 'Passwords do not match';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const user = await register(name.trim(), email.trim(), password);
      setCreatedName(user.name);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') setErrors({ email: error.message });
      else setFormError(getErrorMessage(error));
      setSubmitting(false);
    }
  }

  if (createdName) {
    return (
      <div className="animate-slide-up text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
          <CheckCircle2 className="h-8 w-8" aria-hidden />
        </span>
        <h1 className="mt-6 text-2xl font-semibold text-ink">You’re all set, {createdName.split(' ')[0]}</h1>
        <p className="mt-2 text-sm text-ink-soft">Your account has been created and you are signed in.</p>
        <button type="button" className="btn-primary btn-lg mt-8 w-full" onClick={() => navigate(from ?? '/explore', { replace: true })}>
          {from ? 'Continue' : 'Start exploring events'}
        </button>
      </div>
    );
  }

  return (
    <div className="animate-slide-up">
      <h1 className="text-2xl font-semibold text-ink">Create your account</h1>
      <p className="mt-1.5 text-sm text-ink-soft">It takes less than a minute.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
        {formError && <Alert>{formError}</Alert>}

        <Field label="Full name" error={errors.name}>
          <input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Asha Verma" className={`input ${errors.name ? 'input-error' : ''}`} />
        </Field>

        <Field label="Email" error={errors.email}>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={`input ${errors.email ? 'input-error' : ''}`} />
        </Field>

        <div>
          <Field label="Password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
            <PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a password" invalid={!!errors.password} />
          </Field>
          <PasswordStrength password={password} />
        </div>

        <Field label="Confirm password" error={errors.confirm}>
          <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat your password" invalid={!!errors.confirm} />
        </Field>

        <button type="submit" className="btn-primary btn-lg w-full" disabled={submitting}>
          {submitting && <Spinner className="h-4 w-4" label="Creating account" />}
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-soft">
        Already have an account?{' '}
        <Link to="/login" state={location.state} className="font-medium text-brand-300 hover:text-brand-200">
          Log in
        </Link>
      </p>
    </div>
  );
}
