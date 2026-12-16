import { Field } from '../../components/Field.jsx';
import { THUMBNAIL_TYPES } from '../../features/exams/useThumbnailSelection.js';
import { control, button } from '../../lib/ui.js';

export function SubjectThumbnail({ url }) {
  return url ? (
    <img
      src={url}
      alt=""
      loading="lazy"
      className="aspect-[210/297] w-20 shrink-0 object-cover rounded border border-border"
    />
  ) : null;
}

export function ThumbnailField({ selection, url }) {
  return (
    <div className="flex flex-wrap items-start gap-3">
      <SubjectThumbnail url={selection.previewUrl ?? url} />
      <div className="min-w-0 flex-1">
        <Field
          label="Subject thumbnail"
          optional
          error={selection.error}
          hint="A4 portrait (e.g. 840 x 1188 px). Other shapes are cropped to fit. PNG, JPEG, WebP or GIF up to 5 MB."
        >
          {(props) => (
            <input
              {...props}
              className={control}
              type="file"
              ref={selection.inputRef}
              accept={THUMBNAIL_TYPES.join(',')}
              onChange={selection.choose}
            />
          )}
        </Field>
        {(selection.file || selection.error) && (
          <button type="button" className={button('secondary', 'sm')} onClick={selection.clear}>
            Discard selection
          </button>
        )}
      </div>
    </div>
  );
}
