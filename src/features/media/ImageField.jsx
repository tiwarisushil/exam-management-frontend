import { useQuery } from '@tanstack/react-query';
import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

import { mediaApi } from '../../api/endpoints.js';
import { button, cn, fieldError, iconButtonSm, inputSm, muted, small } from '../../lib/ui.js';
import { toMediaState } from '../questions/question-model.js';
import { imageUrl, uploadQuestionImage } from './upload.js';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';

const IMAGE_THUMB =
  'flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[6px] bg-surface-muted bg-[image:repeating-conic-gradient(var(--color-border)_0%_25%,transparent_0%_50%)] bg-size-[16px_16px] bg-center';

/** Whether this server can accept uploads; the editor stays text-only if not. */
export function useMediaStatus() {
  return useQuery({
    queryKey: ['media', 'status'],
    queryFn: async () => (await mediaApi.status()).data,
    staleTime: 10 * 60_000,
  });
}

/**
 * Upload control plus thumbnails. `multiple` is for the question body (several
 * diagrams); options take a single image. Every image gets a description field,
 * because a diagram is the question for screen-reader users.
 */
export function ImageField({
  images,
  onChange,
  subjectId,
  multiple = false,
  max = 1,
  disabled = false,
  compact = false,
  label = 'Attach image',
  accessibleLabel = label,
  hint,
  required = false,
  collapseDescription = false,
}) {
  const inputRef = useRef(null);
  const [uploads, setUploads] = useState([]); // { id, name, progress }
  const [error, setError] = useState(null);

  const room = max - images.length - uploads.length;
  const itemClass =
    'flex min-w-0 flex-col gap-1.5 rounded-md border border-border bg-surface p-1.5';

  async function handleFiles(fileList) {
    setError(null);
    const files = [...fileList].slice(0, Math.max(room, 0));
    if (files.length === 0) return;

    // Resolve sequentially so order on screen matches the order picked.
    let next = images;
    for (const file of files) {
      const id = `${file.name}-${file.size}-${Date.now()}`;
      setUploads((current) => [...current, { id, name: file.name, progress: 0 }]);
      try {
        const uploaded = await uploadQuestionImage(file, {
          subjectId,
          onProgress: (progress) =>
            setUploads((current) =>
              current.map((entry) => (entry.id === id ? { ...entry, progress } : entry)),
            ),
        });
        next = [...next, toMediaState(uploaded)];
        onChange(next);
      } catch (caught) {
        setError(caught.message);
      } finally {
        setUploads((current) => current.filter((entry) => entry.id !== id));
      }
    }
  }

  function updateAlt(uid, alt) {
    onChange(images.map((item) => (item.uid === uid ? { ...item, alt } : item)));
  }

  function remove(uid) {
    onChange(images.filter((item) => item.uid !== uid));
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {!disabled && room > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <button
            type="button"
            className={cn(
              required
                ? button('secondary', 'sm')
                : 'inline-flex min-h-9 items-center gap-1.5 rounded-sm px-2 text-[13px] font-medium text-text-muted hover:bg-surface-muted hover:text-text',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            )}
            onClick={() => inputRef.current?.click()}
            aria-label={accessibleLabel}
          >
            <ImagePlus size={16} className="shrink-0" aria-hidden="true" />
            {label}
          </button>
          {hint && <span className={cn(muted, small)}>{hint}</span>}
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple={multiple}
            hidden
            onChange={(event) => {
              handleFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </div>
      )}
      {(images.length > 0 || uploads.length > 0) && (
        <ul
          className={cn(
            'grid gap-2.5',
            compact
              ? 'w-40 max-w-full grid-cols-1'
              : 'grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))]',
          )}
        >
          {images.map((item, index) => {
            const description = (
              <input
                className={cn(inputSm, 'min-w-0')}
                value={item.alt}
                onChange={(event) => updateAlt(item.uid, event.target.value)}
                placeholder="Describe the image for screen readers"
                maxLength={300}
                aria-label={`Description for image ${index + 1}`}
              />
            );
            return (
              <li key={item.uid} className={itemClass}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className={IMAGE_THUMB}
                  title="Open full size"
                >
                  <img
                    className="h-auto max-h-full w-auto max-w-full object-contain"
                    src={imageUrl(item.url, compact ? 160 : 400)}
                    alt={item.alt || `Uploaded image ${index + 1}`}
                    loading="lazy"
                    width={item.width}
                    height={item.height}
                  />
                </a>
                {!disabled && (
                  <div className="flex items-center gap-1">
                    {collapseDescription ? (
                      <details className="min-w-0 flex-1">
                        <summary className="cursor-pointer text-sm text-text-muted">
                          Image description
                        </summary>
                        {description}
                      </details>
                    ) : (
                      description
                    )}
                    <button
                      type="button"
                      className={iconButtonSm}
                      onClick={() => remove(item.uid)}
                      aria-label={`Remove image ${index + 1}`}
                      title="Remove image"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
          {uploads.map((entry) => (
            <li
              key={entry.id}
              className={cn(itemClass, 'items-center justify-center')}
              aria-live="polite"
            >
              <span className={IMAGE_THUMB}>
                <LoaderCircle size={20} className="animate-spin-slow" aria-hidden="true" />
              </span>
              <span className={cn(muted, small)}>
                Uploading {entry.name}… {entry.progress}%
              </span>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className={fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
