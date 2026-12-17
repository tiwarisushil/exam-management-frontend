import { useId, useLayoutEffect, useRef } from 'react';
import { BookOpen, ClipboardCheck, X } from 'lucide-react';
import { button, cn, iconButtonSm } from '../../lib/ui.js';

export function ExamDialog({ title, children, onClose, onSubmit, busy = false }) {
  const ref = useRef(null);
  const titleId = useId();
  const Icon = onSubmit ? ClipboardCheck : BookOpen;

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function close(submit = false) {
    const dialog = ref.current;
    if (busy || dialog.dataset.closing) return;
    dialog.dataset.closing = 'true';
    // Start submission immediately, even when the timer is about to expire.
    if (submit) onSubmit();
    await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
    if (dialog.open) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cn(
        'exam-dialog m-auto border border-t-4 border-border border-t-primary bg-surface text-text shadow-lg',
        onSubmit ? 'max-w-md' : 'max-w-2xl',
      )}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className="flex items-center gap-3 border-b border-border p-4 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center bg-primary-soft text-primary-ink">
          <Icon size={22} aria-hidden />
        </span>
        <div>
          <p className="text-xs font-semibold text-primary-ink">
            {onSubmit ? 'Final review' : 'Exam guide'}
          </p>
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
        </div>
        <button
          type="button"
          aria-label="Close"
          className={cn(iconButtonSm, 'ml-auto size-11 shrink-0')}
          disabled={busy}
          onClick={() => close()}
        >
          <X size={19} aria-hidden />
        </button>
      </header>
      <div className="min-h-0 space-y-4 overflow-auto overscroll-contain p-4 text-sm leading-relaxed wrap-anywhere sm:px-6">
        {children}
      </div>
      <footer className="flex flex-wrap justify-end gap-2 border-t border-border p-4 sm:px-6">
        {onSubmit && (
          <button
            type="button"
            className={button('secondary')}
            disabled={busy}
            onClick={() => close()}
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          className={button('primary')}
          disabled={busy}
          onClick={() => close(Boolean(onSubmit))}
        >
          {onSubmit ? 'Submit exam' : 'Back to test'}
        </button>
      </footer>
    </dialog>
  );
}
