import { ArrowRight, Check, Minus } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { ApiError } from '../api/client.js';
import { authApi } from '../api/endpoints.js';
import { useOrganisationAuthBrand } from '../auth/useOrganisationAuthBrand.js';
import { AuthLayout } from './AuthLayout.jsx';
import { AuthPasswordField } from './AuthPasswordField.jsx';

const PASSWORD_RULES = [
  { test: (value) => value.length >= 10, label: 'At least 10 characters' },
  { test: (value) => /[a-z]/.test(value), label: 'Lowercase letter' },
  { test: (value) => /[A-Z]/.test(value), label: 'Uppercase letter' },
  { test: (value) => /\d/.test(value), label: 'A number' },
];

export function ResetPasswordPage() {
  const brand = useOrganisationAuthBrand();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const requirementsId = useId();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const requirements = PASSWORD_RULES.map(({ test, label }) => ({ label, met: test(password) }));
  const invalidLink = !token || error?.code === 'RESET_TOKEN_INVALID';

  async function handleSubmit(event) {
    event.preventDefault();
    if (invalidLink || submitting) return;
    if (requirements.some((requirement) => !requirement.met)) {
      setError({ message: 'Meet every password requirement.' });
      return;
    }
    if (password !== confirm) {
      setError({ message: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await authApi.resetPassword({ token, newPassword: password });
      navigate('/login', { replace: true, state: { passwordReset: true } });
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught
          : { message: 'Could not reset the password. Try again.' },
      );
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Set a new password"
      description={invalidLink ? undefined : 'Choose a new password, then sign in again.'}
      brand={brand}
      footer={<Link to="/login">Back to sign in</Link>}
    >
      {invalidLink ? (
        <>
          <p className="auth-page__error" role="alert">
            {!token ? 'This reset link is incomplete.' : error.message}
          </p>
          <Link to="/forgot-password" className="auth-page__primary">
            Request a new reset link <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </>
      ) : (
        <form className="auth-page__fields" onSubmit={handleSubmit} noValidate>
          <AuthPasswordField
            label="New password"
            name="newPassword"
            autoComplete="new-password"
            aria-describedby={requirementsId}
            value={password}
            visible={showPassword}
            onToggle={() => setShowPassword((visible) => !visible)}
            onChange={(event) => setPassword(event.target.value)}
          />
          <ul id={requirementsId} className="auth-page__requirements">
            {requirements.map(({ label, met }) => {
              const Icon = met ? Check : Minus;
              return (
                <li key={label} data-met={met}>
                  <Icon size={14} aria-hidden="true" />
                  <span>
                    {label}
                    <span className="sr-only">{met ? ', met' : ', required'}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <AuthPasswordField
            label="Confirm password"
            name="confirmPassword"
            autoComplete="new-password"
            value={confirm}
            visible={showPassword}
            onChange={(event) => setConfirm(event.target.value)}
          />
          {error && (
            <p className="auth-page__error" role="alert">
              {error.message}
            </p>
          )}
          <button type="submit" className="auth-page__primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Update password'}
            {!submitting && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
