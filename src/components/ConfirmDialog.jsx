import { useEffect, useId, useRef } from 'react';

import { button, dialog, dialogActions, dialogDescription, dialogTitle } from '../lib/ui.js';

/** Native <dialog>: focus trapping, Escape to close and the backdrop come for free. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'primary',
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  children,
}) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      aria-labelledby={titleId}
    >
      <h2 id={titleId} className={dialogTitle}>
        {title}
      </h2>
      {description && <p className={dialogDescription}>{description}</p>}
      {children}
      <div className={dialogActions}>
        <button type="button" className={button('secondary')} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className={button(tone === 'danger' ? 'danger' : 'primary')}
          onClick={onConfirm}
          disabled={busy || confirmDisabled}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
