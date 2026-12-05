import { Pencil, X } from 'lucide-react';

import { button, cn, muted, small } from '../lib/ui.js';

/**
 * Shared header actions for detail pages that open in view mode.
 * Create flows should stay in edit mode and skip this control.
 */
export function DetailEditToggle({
  editing,
  onEdit,
  onCancel,
  canEdit = true,
  editLabel = 'Edit',
  cancelLabel = 'Cancel',
  className,
  hint,
}) {
  if (!canEdit) {
    return hint ? <p className={cn(muted, small, className)}>{hint}</p> : null;
  }

  if (!editing) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <button type="button" className={button('secondary')} onClick={onEdit}>
          <Pencil size={16} aria-hidden="true" />
          {editLabel}
        </button>
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {hint && <span className={cn(muted, small)}>{hint}</span>}
      <button type="button" className={button('secondary')} onClick={onCancel}>
        <X size={16} aria-hidden="true" />
        {cancelLabel}
      </button>
    </div>
  );
}
