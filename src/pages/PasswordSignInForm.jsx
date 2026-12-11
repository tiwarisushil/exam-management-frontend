import { ArrowRight, Mail } from 'lucide-react';
import { useState } from 'react';

import { Field } from '../components/Field.jsx';
import { AuthPasswordField } from './AuthPasswordField.jsx';

export function PasswordSignInForm({ onSubmit, busy, error, recovery, submitLabel = 'Sign in' }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form
      className="auth-page__fields"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSubmit(event);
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
              autoComplete="username"
              placeholder="you@example.com"
              required
            />
          </div>
        )}
      </Field>
      <AuthPasswordField
        label="Password"
        name="password"
        autoComplete="current-password"
        visible={showPassword}
        onToggle={() => setShowPassword((visible) => !visible)}
      />
      {recovery}
      {error && (
        <p className="auth-page__error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="auth-page__primary" disabled={busy}>
        {busy ? 'Signing in…' : submitLabel}
        {!busy && <ArrowRight size={17} aria-hidden="true" />}
      </button>
    </form>
  );
}
