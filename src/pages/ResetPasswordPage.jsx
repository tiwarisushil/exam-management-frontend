import { Breadcrumbs } from '../layout/Breadcrumbs.jsx';
import { Check, Eye, EyeOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { ApiError } from '../api/client.js';
import { authApi } from '../api/endpoints.js';
import { Field } from '../components/Field.jsx';
import { signInLink } from '../config/organisation.js';
import { BrandMark } from '../layout/BrandMark.jsx';
import {
  buttonBase,
  buttonVariants,
  cn,
  control,
  eyebrowBase,
  fieldError,
  iconButtonSm,
} from '../lib/ui.js';

const authInput = cn(control, 'h-11 px-3');
const authInputAffix = cn(control, 'h-11 pr-10 pl-3');

const PASSWORD_RULES = [
  { test: (value) => value.length >= 10, label: 'At least 10 characters' },
  { test: (value) => /[a-z]/.test(value), label: 'A lowercase letter' },
  { test: (value) => /[A-Z]/.test(value), label: 'An uppercase letter' },
  { test: (value) => /\d/.test(value), label: 'A number' },
];

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const passwordOk = useMemo(
    () => PASSWORD_RULES.every((rule) => rule.test(password)),
    [password],
  );

  async function handleSubmit(event) {
    event.preventDefault();
    if (!token) {
      setError('This reset link is missing a token. Request a new one.');
      return;
    }
    if (!passwordOk) {
      setError('Meet every password requirement.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await authApi.resetPassword({ token, newPassword: password });
      navigate('/login', { replace: true, state: { passwordReset: true } });
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : 'Could not reset the password. Try again.',
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-5 py-12">
      <div className="flex w-[min(420px,100%)] flex-col gap-6">
        <Breadcrumbs area="auth" />
        <BrandMark to="/" large />
        <div>
          <p className={cn(eyebrowBase, 'tracking-[0.1em] text-text')}>Account recovery</p>
          <h1 className="mt-2 text-[28px] font-bold tracking-[-0.03em]">Set a new password</h1>
          <p className="mt-2 text-[14.5px] text-text-muted">
            Choose a new password for your account. You will sign in again afterwards.
          </p>
        </div>

        {!token ? (
          <p className={fieldError} role="alert">
            This reset link is incomplete.{' '}
            <Link to="/forgot-password" className="font-semibold underline">
              Request a new one
            </Link>
            .
          </p>
        ) : (
          <form className="flex flex-col gap-3.5" onSubmit={handleSubmit} noValidate>
            <Field label="New password">
              {(props) => (
                <div className="relative flex items-center">
                  <input
                    {...props}
                    className={authInputAffix}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    autoFocus
                  />
                  <button
                    type="button"
                    className={cn(iconButtonSm, 'absolute right-1.5')}
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              )}
            </Field>

            <ul className="grid grid-cols-2 gap-1.5 text-[12.5px]">
              {PASSWORD_RULES.map((rule) => {
                const ok = rule.test(password);
                return (
                  <li
                    key={rule.label}
                    className={cn('flex items-center gap-1.5', ok ? 'text-success' : 'text-text-subtle')}
                  >
                    <Check size={14} className={ok ? undefined : 'opacity-35'} aria-hidden="true" />
                    {rule.label}
                  </li>
                );
              })}
            </ul>

            <Field label="Confirm password">
              {(props) => (
                <input
                  {...props}
                  className={authInput}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  required
                />
              )}
            </Field>

            {error ? (
              <p className={fieldError} role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              className={cn(buttonBase, buttonVariants.primary, 'h-11')}
              disabled={submitting}
            >
              {submitting ? 'Saving…' : 'Update password'}
            </button>
          </form>
        )}

        <p className="text-[13.5px] text-text-muted">
          <Link to={signInLink} className="font-semibold text-accent-text hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
