import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cardHead, cn, dialogLarge, dialogTitle, iconButtonSm } from '../lib/ui.js';

export function DetailDialog({ title, onClose, children }) {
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
      className={dialogLarge}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex flex-col gap-4">
        <div className={cardHead}>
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
