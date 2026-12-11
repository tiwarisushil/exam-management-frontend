import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Info, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';

import { isIndividual } from '../config/organisation.js';
import { organisationLoginPresentation } from '../config/organisation-login.js';
import {
  INDIVIDUAL_BASE_PATH,
  individualLoginDestination,
  individualLoginHref,
  individualReturnSearch,
} from '../config/individual-navigation.js';
import { ApiError } from '../api/client.js';
import { authApi } from '../api/endpoints.js';
import { homePathFor, useAuth } from '../auth/useAuth.js';
import { useOrganisationAuthBrand } from '../auth/useOrganisationAuthBrand.js';
import { ErrorNotice } from '../components/ErrorNotice.jsx';
import { Field } from '../components/Field.jsx';
import { FullPageState } from '../components/FullPageState.jsx';
import { AuthLayout } from './AuthLayout.jsx';
import { PasswordSignInForm } from './PasswordSignInForm.jsx';
import { IndividualOtpForm } from './individual/IndividualOtpForm.jsx';

function IndividualAuthRedirect({ to }) {
  useEffect(() => window.location.replace(to), [to]);
  return <FullPageState loading title="Opening Individual learning" />;
}

export function IndividualLoginRedirect({ recovery = false }) {
  const location = useLocation();
  return <IndividualAuthRedirect to={individualLoginHref(recovery ? {} : location)} />;
}

export function LoginPage() {
  const { status, user, login, notice } = useAuth();
  const brand = useOrganisationAuthBrand();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const passwordReset = !isIndividual && Boolean(location.state?.passwordReset);
  const individualDestination = isIndividual ? individualLoginDestination(location.search) : null;
  const redirectTo =
    from && from !== '/' && from !== '/login' && from !== '/register' ? from : null;

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (status === 'loading') return <FullPageState loading title="Checking your session" />;
  if (status === 'authenticated' && user) {
    if (individualDestination) return <IndividualAuthRedirect to={individualDestination} />;
    return <Navigate to={redirectTo || homePathFor(user)} replace />;
  }
  if (isIndividual) {
    return (
      <IndividualLoginForm
        search={location.search}
        destination={individualDestination}
        notice={notice}
      />
    );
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
      navigate(redirectTo || homePathFor(loggedIn), { replace: true });
    } catch (caught) {
      setError(describeLoginError(caught));
      setSubmitting(false);
    }
  }

  const presentation = organisationLoginPresentation(brand.name, brand.loginPage);
  return (
    <AuthLayout
      title={presentation.title}
      description={presentation.message}
      appearance={presentation.style}
      brand={brand}
      logoUrl={brand.logoUrl}
      showHomeLink
    >
      {(notice || passwordReset) && (
        <p className="auth-page__notice" role="status">
          <Info size={17} aria-hidden="true" />
          {passwordReset ? 'Password updated. Sign in with your new password.' : notice}
        </p>
      )}
      <PasswordSignInForm
        onSubmit={handleSubmit}
        busy={submitting}
        error={error}
        recovery={
          <Link to="/forgot-password" className="auth-page__recovery">
            Forgot password?
          </Link>
        }
      />
    </AuthLayout>
  );
}

const googleNotices = new Map([
  ['unavailable', 'Google sign-in is currently unavailable. You can continue with email.'],
  ['cancelled', 'Google sign-in was cancelled.'],
  ['failed', 'Google sign-in could not be completed. Please try again.'],
  ['account', 'This Google account could not be used for Individual sign-in.'],
]);

function IndividualLoginForm({ search, destination, notice }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState(null);
  const params = new URLSearchParams(search);
  const googleNotice = googleNotices.get(params.get('google'));
  const footer = (
    <p>
      New here?{' '}
      <Link to={INDIVIDUAL_BASE_PATH + '/register' + individualReturnSearch(search)} reloadDocument>
        Create an Individual account
      </Link>
    </p>
  );
  const request = useMutation({
    mutationFn: authApi.requestIndividualCode,
    onSuccess: ({ data }, address) => setChallenge({ ...data, email: address }),
  });
  const verify = useMutation({
    mutationFn: (code) => login({ challengeId: challenge.challengeId, code }),
    onSuccess: () => window.location.replace(destination),
  });

  function requestCode(address) {
    setEmail(address);
    verify.reset();
    request.mutate(address);
  }

  if (challenge) {
    return (
      <AuthLayout title="Check your email" footer={footer} showHomeLink>
        <IndividualOtpForm
          key={challenge.challengeId}
          email={challenge.email}
          error={verify.error || request.error}
          busy={request.isPending || verify.isPending}
          onVerify={verify.mutate}
          onResend={() => requestCode(challenge.email)}
          onEdit={() => {
            setChallenge(null);
            request.reset();
            verify.reset();
          }}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Sign in"
      description="Use Google or get a one-time code by email."
      footer={footer}
      showHomeLink
    >
      {notice && (
        <p className="auth-page__notice" role="status">
          <Info size={17} aria-hidden="true" />
          {notice}
        </p>
      )}
      <div className="auth-page__provider">
        <a className="auth-page__google" href={authApi.individualGoogleUrl(params.get('from'))}>
          <img src="/google-sign-in.png" width="180" height="40" alt="Sign in with Google" />
        </a>
        {googleNotice && (
          <p className="auth-page__notice" role="status">
            <Info size={17} aria-hidden="true" />
            {googleNotice}
          </p>
        )}
      </div>
      <p className="auth-page__divider">or use email</p>
      <form
        className="auth-page__fields"
        onSubmit={(event) => {
          event.preventDefault();
          const address = String(new FormData(event.currentTarget).get('email') ?? '').trim();
          if (!request.isPending) requestCode(address);
        }}
      >
        <Field label="Email address">
          {(props) => (
            <div className="auth-page__input-icon">
              <Mail size={18} aria-hidden="true" />
              <input
                {...props}
                className="auth-page__control"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                defaultValue={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
          )}
        </Field>
        <ErrorNotice title="Could not request a code" error={request.error} />
        <button type="submit" className="auth-page__primary" disabled={request.isPending}>
          {request.isPending ? 'Requesting code…' : 'Send sign-in code'}
          {!request.isPending && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>
    </AuthLayout>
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
