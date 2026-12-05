import { Breadcrumbs } from '../layout/Breadcrumbs.jsx';
import { useState } from 'react';
import { Link } from 'react-router';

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
  notice as noticeStyle,
} from '../lib/ui.js';

const authInput = cn(control, 'h-11 px-3');

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const { data } = await authApi.forgotPassword({ email: email.trim() });
      setResult(data);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : 'Could not start a reset. Try again.',
      );
    } finally {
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
          <h1 className="mt-2 text-[28px] font-bold tracking-[-0.03em]">Forgot password</h1>
          <p className="mt-2 text-[14.5px] text-text-muted">
            Enter your email. If an account exists, we prepare a reset link (shown here in
            development when email is not configured).
          </p>
        </div>

        {result ? (
          <div className="flex flex-col gap-4">
            <div className={noticeStyle.info} role="status">
              <p className="flex-1">{result.message}</p>
            </div>
            {result.resetToken ? (
              <div className="rounded-md border border-border bg-surface-muted p-3 text-[13px]">
                <p className="font-semibold">Development reset link</p>
                <Link
                  to={`/reset-password?token=${result.resetToken}`}
                  className="mt-2 inline-block font-semibold text-accent-text hover:underline"
                >
                  Continue to set a new password
                </Link>
              </div>
            ) : null}
            <Link to={signInLink} className={cn(buttonBase, buttonVariants.secondary, 'h-11 justify-center')}>
              Back to sign in
            </Link>
          </div>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <Field label="Email">
              {(props) => (
                <input
                  {...props}
                  className={authInput}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoFocus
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
              disabled={submitting || !email.trim()}
            >
              {submitting ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="text-[13.5px] text-text-muted">
          Remembered it?{' '}
          <Link to={signInLink} className="font-semibold text-accent-text hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
