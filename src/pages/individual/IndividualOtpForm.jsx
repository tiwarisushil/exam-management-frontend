import { ArrowRight, Pencil, RotateCw } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';

export function IndividualOtpForm({
  email,
  error,
  busy,
  onVerify,
  onResend,
  onEdit,
  submitLabel = 'Sign in',
}) {
  const input = useRef(null);
  useEffect(() => input.current?.focus(), []);

  return (
    <form
      className="auth-page__fields"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onVerify(new FormData(event.currentTarget).get('code'));
      }}
    >
      <p className="auth-page__recipient">
        Enter the six-digit code for <strong>{email}</strong>.
      </p>
      <Field label="Verification code">
        {(props) => (
          <input
            {...props}
            ref={input}
            className="auth-page__control auth-page__code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="••••••"
            required
          />
        )}
      </Field>
      <ErrorNotice title="Could not verify your email" error={error} />
      <button type="submit" className="auth-page__primary" disabled={busy}>
        {busy ? 'Please wait…' : submitLabel}
        {!busy && <ArrowRight size={18} aria-hidden="true" />}
      </button>
      <div className="auth-page__code-actions">
        <button type="button" onClick={onEdit} disabled={busy}>
          <Pencil size={15} aria-hidden="true" />
          Change email
        </button>
        <button type="button" onClick={onResend} disabled={busy}>
          <RotateCw size={15} aria-hidden="true" />
          Resend code
        </button>
      </div>
    </form>
  );
}
