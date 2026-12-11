import { useEffect, useRef, useState } from 'react';

export const THUMBNAIL_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

export function useThumbnailSelection() {
  const inputRef = useRef(null);
  const [selection, setSelection] = useState(null);
  const [error, setError] = useState('');
  const previewUrl = selection?.url;

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function clear() {
    if (inputRef.current) inputRef.current.value = '';
    setSelection(null);
    setError('');
  }

  function choose(event) {
    const file = event.target.files[0];
    if (
      file &&
      (!file.size || file.size > MAX_BYTES || (file.type && !THUMBNAIL_TYPES.includes(file.type)))
    ) {
      clear();
      setError('Choose a non-empty PNG, JPEG, WebP or GIF up to 5 MB.');
      return;
    }
    setError('');
    setSelection(file ? { file, url: URL.createObjectURL(file) } : null);
  }

  return { inputRef, file: selection?.file, previewUrl, error, clear, choose };
}
