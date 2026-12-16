import { useEffect, useRef } from 'react';
import { button, cn, dialogLarge, dialogTitle } from '../../lib/ui.js';

export function PaperPdfDialog({ preview, onClose, onEditHeader }) {
  const dialog = useRef(null);
  const viewer = useRef(null);

  useEffect(() => {
    const url = URL.createObjectURL(preview.blob);
    const element = dialog.current;
    viewer.current.src = `${url}#toolbar=0&navpanes=0&view=Fit`;
    element.showModal();
    return () => {
      element.close();
      URL.revokeObjectURL(url);
    };
  }, [preview]);

  return (
    <dialog
      ref={dialog}
      className={cn(
        dialogLarge,
        'h-dvh max-h-dvh! flex-col overflow-hidden rounded-none! open:flex',
      )}
      aria-labelledby="paper-pdf-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-4">
        <h2 id="paper-pdf-title" className={cn(dialogTitle, 'min-w-0')}>
          {preview.title}
        </h2>
        <div className="flex shrink-0 gap-2">
          {onEditHeader && (
            <button
              type="button"
              className={cn(button('secondary', 'sm'), 'max-sm:h-11')}
              onClick={onEditHeader}
            >
              Edit header
            </button>
          )}
          <button
            type="button"
            className={cn(button('secondary', 'sm'), 'max-sm:h-11')}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
      <iframe
        ref={viewer}
        title={`${preview.title} PDF preview`}
        className="mt-3 block min-h-0 w-full flex-1 border border-border bg-surface-muted"
      />
    </dialog>
  );
}
