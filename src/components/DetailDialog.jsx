import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import {
  cardHead,
  cn,
  dialogExtraWide,
  dialogLarge,
  dialogTitle,
  iconButtonSm,
} from '../lib/ui.js';

export function DetailDialog({
  title,
  onClose,
  children,
  containScroll = false,
  extraWide = false,
}) {
  const ref = useRef(null);
  const headingId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={cn(
        extraWide ? dialogExtraWide : dialogLarge,
        containScroll && 'flex-col overflow-hidden open:flex',
      )}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className={cn('flex flex-col gap-4', containScroll && 'min-h-0')}>
        <div className={cn(cardHead, containScroll && 'shrink-0')}>
          <h2 id={headingId} className={dialogTitle}>
            {title}
          </h2>
          <button
            type="button"
            className={cn(iconButtonSm, 'max-sm:size-11')}
            aria-label="Close"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
