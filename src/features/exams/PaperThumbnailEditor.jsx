import { Send } from 'lucide-react';
import { useId } from 'react';

import { Field } from '../../components/Field.jsx';
import { button, cn, control, fieldError } from '../../lib/ui.js';
import { CatalogPaperCard } from './CatalogPaperCard.jsx';
import { THUMBNAIL_TYPES } from './useThumbnailSelection.js';

export function PaperThumbnailEditor({
  paper,
  isMock,
  selection,
  editable,
  busy,
  onSelectionChange,
  onSave,
  saveError,
}) {
  const titleId = useId();

  return (
    <section className="grid min-w-0 content-start gap-3" aria-labelledby={titleId}>
      <h3 id={titleId} className="font-semibold">
        Catalog preview
      </h3>
      <CatalogPaperCard
        paper={{ ...paper, thumbnailUrl: selection.previewUrl ?? paper.thumbnailUrl }}
        isMock={isMock}
        showPrice={isMock}
        actions={
          <button type="button" className={button('primary', 'sm')} disabled>
            {!isMock && <Send size={14} aria-hidden="true" />}
            Enrol
          </button>
        }
      />
      {editable && (
        <>
          <Field
            label={paper.thumbnailUrl ? 'Replace thumbnail' : 'Thumbnail image'}
            hint="PNG, JPEG, WebP or GIF, up to 5 MB. The full image fits inside a 3:2 frame."
            error={selection.error && <span role="alert">{selection.error}</span>}
          >
            {(props) => (
              <input
                {...props}
                ref={selection.inputRef}
                className={cn(
                  control,
                  'p-2 file:mr-2 file:border-0 file:bg-primary-soft file:px-2 file:py-1 file:text-primary-ink',
                )}
                type="file"
                accept={THUMBNAIL_TYPES.join(',')}
                onChange={(event) => {
                  onSelectionChange();
                  selection.choose(event);
                }}
                disabled={busy}
              />
            )}
          </Field>
          {(selection.file || selection.error || onSave) && (
            <div className="flex flex-wrap gap-2">
              {(selection.file || selection.error) && (
                <button
                  type="button"
                  className={button('secondary', 'sm')}
                  disabled={busy}
                  onClick={selection.clear}
                >
                  Discard selection
                </button>
              )}
              {onSave && (
                <button
                  type="button"
                  className={button('primary', 'sm')}
                  disabled={busy || !selection.file}
                  onClick={onSave}
                >
                  {busy ? 'Saving…' : 'Save thumbnail'}
                </button>
              )}
            </div>
          )}
          {onSave && saveError && (
            <p className={fieldError} role="alert">
              {saveError}
            </p>
          )}
        </>
      )}
    </section>
  );
}
