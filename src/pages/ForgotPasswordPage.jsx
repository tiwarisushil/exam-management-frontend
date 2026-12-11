import { ArrowRight, Info, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../api/client.js';
import { authApi } from '../api/endpoints.js';
import { useOrganisationAuthBrand } from '../auth/useOrganisationAuthBrand.js';
import { Field } from '../components/Field.jsx';
import { AuthLayout } from './AuthLayout.jsx';

export function ForgotPasswordPage() {
  const brand = useOrganisationAuthBrand();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const address = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    if (!address) return;

    setSubmitting(true);
    setError(null);
    try {
      const { data } = await authApi.forgotPassword({ email: address });
      setResult(data);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not start a reset. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={
        result ? (result.resetToken ? 'Reset link ready' : 'Check your email') : 'Forgot password'
      }
      description={
        result ? undefined : 'Enter your organisation email to request a password reset link.'
      }
      brand={brand}
      footer={<Link to="/login">Back to sign in</Link>}
    >
      {result ? (
        <div className="auth-page__fields">
          <p className="auth-page__notice" role="status">
            <Info size={17} aria-hidden="true" />
            {result.message}
          </p>
          {result.resetToken && (
            <Link
              to={{
                pathname: '/reset-password',
                search: '?' + new URLSearchParams({ token: result.resetToken }),
              }}
              className="auth-page__primary"
            >
              Open development reset link <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
      ) : (
        <form className="auth-page__fields" onSubmit={handleSubmit} noValidate>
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
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            )}
          </Field>
          {error && (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="auth-page__primary"
            disabled={submitting || !email.trim()}
          >
            {submitting ? 'Sending…' : 'Send reset link'}
            {!submitting && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
