import { API_BASE_URL, ApiError, api } from '../../api/client.js';
import { mediaApi } from '../../api/endpoints.js';

/** Reads pixel size so the exam UI can reserve space before the image loads. */
function readDimensions(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve({ width: image.naturalWidth || undefined, height: image.naturalHeight || undefined });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      resolve({});
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });
}

/** POST with upload progress; fetch cannot report upload progress. */
function send({ url, body, headers = {}, onProgress, signal, withCredentials = false }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.responseType = 'json';
    xhr.withCredentials = withCredentials;
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      const payload = xhr.response;
      if (xhr.status >= 200 && xhr.status < 300) resolve(payload);
      else {
        reject(
          new ApiError({
            status: xhr.status,
            code: payload?.error?.code ?? 'UPLOAD_FAILED',
            message:
              payload?.error?.message ??
              payload?.message ??
              (xhr.status === 413 ? 'The image is too large.' : 'The image could not be uploaded.'),
          }),
        );
      }
    };
    xhr.onerror = () =>
      reject(
        new ApiError({
          status: 0,
          code: 'UPLOAD_FAILED',
          message: 'Network error while uploading the image.',
        }),
      );

    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(body);
  });
}

/**
 * Uploads one image and resolves to the reference the question payload expects.
 *
 * The authenticated server selects the storage folder for both drivers.
 */
export async function uploadQuestionImage(file, { subjectId, signal, onProgress } = {}) {
  const { data: auth } = await mediaApi.uploadAuth({ subjectId: subjectId || undefined });

  if (!auth.allowedTypes.includes(file.type)) {
    const names = auth.allowedTypes.map((type) =>
      type.split('/')[1].replace('svg+xml', 'svg').toUpperCase(),
    );
    throw new ApiError({
      status: 400,
      code: 'UNSUPPORTED_FILE',
      message: `Use a ${names.join(', ')} image.`,
    });
  }
  if (file.size > auth.maxFileBytes) {
    throw new ApiError({
      status: 400,
      code: 'FILE_TOO_LARGE',
      message: `Images must be under ${Math.round(auth.maxFileBytes / 1024 / 1024)} MB.`,
    });
  }

  const dimensions = await readDimensions(file);

  const separator = auth.uploadUrl.includes('?') ? '&' : '?';
  // uploadUrl is the API path including the prefix; the client base URL already ends in it.
  const url = new URL(auth.uploadUrl, new URL(API_BASE_URL, window.location.origin)).href;
  const uploadOnce = () =>
    send({
      url: `${url}${separator}fileName=${encodeURIComponent(file.name)}`,
      body: file,
      headers: {
        Authorization: `Bearer ${api.getAccessToken()}`,
        'Content-Type': 'application/octet-stream',
      },
      onProgress,
      signal,
    });

  let result;
  try {
    result = await uploadOnce();
  } catch (error) {
    // The access token may have expired since upload-auth; refresh once and retry.
    if (error.status !== 401) throw error;
    await api.refreshOnce();
    result = await uploadOnce();
  }
  const media = result.data;
  return {
    ...media,
    width: media.width ?? dimensions.width,
    height: media.height ?? dimensions.height,
    alt: '',
  };
}

/** ImageKit resizes on the fly; previews use a small rendition instead of the original. */
export function imageUrl(url, width) {
  if (!width || !url) return url;
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith('imagekit.io')) return url;
    parsed.searchParams.set('tr', `w-${width},q-80`);
    return parsed.toString();
  } catch {
    return url;
  }
}
