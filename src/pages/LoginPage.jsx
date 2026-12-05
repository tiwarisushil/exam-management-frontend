import { Breadcrumbs } from '../layout/Breadcrumbs.jsx';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Eye, EyeOff, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';

import { isIndividual } from '../config/organisation.js';
import {
  INDIVIDUAL_BASE_PATH,
  individualLoginDestination,
  individualLoginHref,
} from '../config/individual-navigation.js';
import { ApiError } from '../api/client.js';
import { homePathFor, useAuth } from '../auth/AuthContext.jsx';
import { Field } from '../components/Field.jsx';
import { FullPageState } from '../components/FullPageState.jsx';
import { BRAND } from '../config/brand.js';
import './login.css';
import {
  buttonBase,
  buttonVariants,
  cn,
  control,
  fieldError,
  iconButtonSm,
  notice as noticeStyle,
} from '../lib/ui.js';

const authInput = cn(control, 'h-12 rounded-xl px-4 text-base');
const authInputAffix = cn(authInput, 'pr-12');

function IndividualAuthRedirect({ to }) {
  useEffect(() => window.location.replace(to), [to]);
  return <FullPageState loading title="Opening Individual learning" />;
}

export function IndividualLoginRedirect() {
  const location = useLocation();
  return <IndividualAuthRedirect to={individualLoginHref(location)} />;
}

export function LoginPage() {
  const { status, user, login, notice } = useAuth();
  const brand = useQuery({ queryKey: ['branding'], enabled: false }).data ?? BRAND;
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const passwordReset =
    Boolean(location.state?.passwordReset) ||
    (isIndividual && new URLSearchParams(location.search).get('passwordReset') === '1');
  const individualDestination = isIndividual ? individualLoginDestination(location.search) : null;
  const redirectTo =
    from && from !== '/' && from !== '/login' && from !== '/register' ? from : null;

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (status === 'loading') return <FullPageState loading title="Checking your session" />;
  if (status === 'authenticated' && user) {
    if (individualDestination) return <IndividualAuthRedirect to={individualDestination} />;
    return <Navigate to={redirectTo || homePathFor(user)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    // Read what is in the form at submit time, including values filled by Chrome.
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') ?? '').trim();
    const password = String(fields.get('password') ?? '');
    setSubmitting(true);
    setError(null);

    try {
      const loggedIn = await login({ email, password });
      if (individualDestination) window.location.replace(individualDestination);
      else navigate(redirectTo || homePathFor(loggedIn), { replace: true });
    } catch (caught) {
      setError(describeLoginError(caught));
      setSubmitting(false);
    }
  }

  return (
    <main className="organisation-login">
      <div className="organisation-login__layout">
        <section className="organisation-login__brand" aria-label={brand.name}>
          <Link
            to="/"
            reloadDocument={isIndividual}
            className="organisation-login__identity"
            aria-label={brand.name + ' home'}
          >
            {brand.logoUrl ? (
              <img src={brand.logoUrl} alt="" />
            ) : (
              <span aria-hidden="true">
                {brand.name
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((word) => word[0])
                  .join('')}
              </span>
            )}
          </Link>
          <div className="organisation-login__heading">
            <p>{brand.name}</p>
            {brand.tagline && <p className="organisation-login__tagline">{brand.tagline}</p>}
          </div>
          <div className="organisation-login__art" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>

        <section className="organisation-login__form" aria-labelledby="login-heading">
          <Breadcrumbs area="auth" />
          <header className="grid gap-2.5">
            <h1
              id="login-heading"
              className="text-[clamp(2rem,4vw,2.75rem)] leading-[1.05] font-bold tracking-[-0.05em] text-text"
            >
              Sign in
            </h1>
            <p className="text-sm leading-relaxed text-text-muted">
              {isIndividual
                ? 'Use your Individual email and password.'
                : 'Use your organisation email and password.'}
            </p>
          </header>

          {(notice || passwordReset) && (
            <div className={noticeStyle.info} role="status">
              <Info size={18} aria-hidden="true" />
              <p className="flex-1">
                {passwordReset ? 'Password updated. Sign in with your new password.' : notice}
              </p>
            </div>
          )}

          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <Field label="Email">
              {(props) => (
                <input
                  {...props}
                  className={authInput}
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                />
              )}
            </Field>

            <Field label="Password">
              {(props) => (
                <div className="relative flex items-center">
                  <input
                    {...props}
                    className={authInputAffix}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className={cn(iconButtonSm, 'absolute right-1.5 size-9 rounded-lg')}
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              )}
            </Field>

            <p className="-mt-1 text-right text-[13px]">
              <Link
                to={isIndividual ? INDIVIDUAL_BASE_PATH + '/forgot-password' : '/forgot-password'}
                reloadDocument={isIndividual}
                className="font-semibold text-accent-text hover:underline"
              >
                Forgot password?
              </Link>
            </p>

            {error && (
              <p className={fieldError} role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className={cn(
                buttonBase,
                buttonVariants.primary,
                'mt-1 h-12 w-full justify-center gap-2 rounded-xl px-4 text-sm',
              )}
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting && <ArrowRight size={17} aria-hidden="true" />}
            </button>
          </form>
          {isIndividual && (
            <Link
              to={INDIVIDUAL_BASE_PATH + '/register'}
              reloadDocument
              className="mt-4 block text-center text-sm font-semibold text-accent-text"
            >
              Create an Individual account
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}

function describeLoginError(error) {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';

  switch (error.code) {
    case 'INVALID_CREDENTIALS': {
      const remaining = error.details?.attemptsRemaining;
      return typeof remaining === 'number' && remaining <= 3
        ? `Incorrect email or password. ${remaining} attempt${remaining === 1 ? '' : 's'} left before a temporary lock.`
        : 'Incorrect email or password.';
    }
    case 'ACCOUNT_LOCKED': {
      const minutes = Math.ceil((error.details?.retryAfterSeconds ?? 60) / 60);
      return `Too many failed attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`;
    }
    case 'ACCOUNT_DISABLED':
      return 'This account is disabled. Contact your administrator.';
    case 'RATE_LIMITED':
      return 'Too many requests. Wait a minute and try again.';
    case 'VALIDATION_ERROR':
      return 'Enter a valid email address and your password.';
    default:
      return error.message;
  }
}
