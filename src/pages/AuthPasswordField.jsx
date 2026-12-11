import { Eye, EyeOff, LockKeyhole } from 'lucide-react';

import { Field } from '../components/Field.jsx';

export function AuthPasswordField({ label, visible, onToggle, ...inputProps }) {
  return (
    <Field label={label}>
      {(props) => (
        <div
          className={
            onToggle ? 'auth-page__input-icon auth-page__password' : 'auth-page__input-icon'
          }
        >
          <LockKeyhole size={18} aria-hidden="true" />
          <input
            {...props}
            className="auth-page__control"
            type={visible ? 'text' : 'password'}
            required
            {...inputProps}
          />
          {onToggle && (
            <button
              type="button"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={onToggle}
            >
              {visible ? (
                <EyeOff size={17} aria-hidden="true" />
              ) : (
                <Eye size={17} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      )}
    </Field>
  );
}
