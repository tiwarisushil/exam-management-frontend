import { useId } from 'react';

import { cn, field, fieldError, fieldHint, fieldHintInline, fieldLabel } from '../lib/ui.js';

/**
 * Label + control + hint/error, wired for screen readers. The control is a
 * render prop so it receives the generated id and aria attributes; controls
 * built from lib/ui.js turn red through `aria-invalid`.
 */
export function Field({ label, hint, error, optional = false, className = '', children }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn(field, className)}>
      {label && (
        <label className={fieldLabel} htmlFor={id}>
          {label}
          {optional && <span className={fieldHintInline}>Optional</span>}
        </label>
      )}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {hint && !error && (
        <p className={fieldHint} id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className={fieldError} id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}
