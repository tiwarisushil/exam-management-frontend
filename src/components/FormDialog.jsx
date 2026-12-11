import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

import {
  button,
  dialog,
  dialogActions,
  dialogDescription,
  dialogLarge,
  dialogTitle,
  dialogWide,
  fieldError,
  iconButton,
  stack,
} from '../lib/ui.js';

const layouts = { regular: dialog, wide: dialogWide, large: dialogLarge };

/** Modal form on the native <dialog>, for quick create flows (subject, teacher). */
export function FormDialog({
  open,
  title,
  description,
  submitLabel = 'Save',
  submitDisabled = false,
  busy = false,
  error,
  onSubmit,
  onClose,
  size = 'regular',
  initialFocusRef,
  children,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      initialFocusRef?.current?.focus();
    }
    if (!open && element.open) element.close();
  }, [open, initialFocusRef]);

  return (
    <dialog
      ref={ref}
      className={layouts[size]}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="form-dialog-title"
    >
      <form
        className={stack}
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && !submitDisabled) onSubmit();
        }}
        noValidate
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="form-dialog-title" className={dialogTitle}>
              {title}
            </h2>
            {description && <p className={dialogDescription}>{description}</p>}
          </div>
          <button
            type="button"
            className={iconButton}
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {open && children}

        {error && (
          <p className={fieldError} role="alert">
            {error}
          </p>
        )}

        <div className={dialogActions}>
          <button type="button" className={button('secondary')} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={button('primary')} disabled={busy || submitDisabled}>
            {busy ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
