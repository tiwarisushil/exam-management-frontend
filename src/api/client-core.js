/**
 * Framework-free HTTP client for the backend's response envelope.
 *
 * Token model (see backend README, "Auth"):
 *  - the access token lives only in memory, never in storage
 *  - the refresh session is an httpOnly cookie the browser sends to /auth/*
 *
 * The backend rotates the refresh session on every use and treats a replayed
 * token as a leak, revoking every session for the user. Two refreshes racing
 * with the same cookie (React StrictMode double effects, parallel 401s, two
 * tabs opening together) would therefore log the user out everywhere. Every
 * refresh goes through `refreshOnce`, which is single-flight inside a tab and
 * serialized across tabs with the Web Locks API.
 */

function requestErrorMessage(status, message) {
  if (status === 413) return 'This upload is too large. Choose a smaller file or shorten the text.';
  if (status === 500) return 'We could not complete your request. Please try again shortly.';
  if (status === 504 || status === 408)
    return 'The request timed out. Check whether your changes were saved before trying again.';
  if (message) return message;
  if (status === 429) return 'Too many requests. Wait a moment and try again.';
  if (status >= 500) return 'The service is temporarily unavailable. Please try again shortly.';
  return 'We could not confirm your request. Refresh the page and check your changes.';
}

export class ApiError extends Error {
  constructor({ status, code, message, details, requestId }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }

  /** Field-level issues keyed by field name, with the `body.` / `query.` prefix removed. */
  get fieldErrors() {
    if (!Array.isArray(this.details)) return {};

    const errors = {};
    for (const issue of this.details) {
      if (!issue?.field) continue;
      const field = issue.field.replace(/^(body|query|params)\./, '');
      errors[field] ??= issue.message;
    }
    return errors;
  }
}

const REFRESH_LOCK = 'ems-refresh-session';

/** Codes that mean "the access token is no good, try a refresh". */
const REFRESHABLE = new Set(['TOKEN_EXPIRED', 'TOKEN_INVALID', 'TOKEN_MISSING']);

export function createApiClient({ baseUrl, fetchImpl = globalThis.fetch, locks, tokenStore } = {}) {
  let accessToken = tokenStore?.get() ?? null;
  let inflightRefresh = null;
  const listeners = new Set();

  function setAccessToken(token) {
    accessToken = token ?? null;
    if (tokenStore) tokenStore.set(accessToken);
  }

  function getAccessToken() {
    if (tokenStore) {
      const storedToken = tokenStore.get();
      if (storedToken !== accessToken) accessToken = storedToken;
    }
    return accessToken;
  }

  /** Called when the session cannot be recovered, so the UI can route to login. */
  function onSessionExpired(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  async function send(path, { method = 'GET', body, query, auth = true, signal } = {}) {
    const headers = { Accept: 'application/json' };
    const binary = body instanceof Blob;
    const multipart = body instanceof FormData;
    if (body !== undefined && !multipart) {
      headers['Content-Type'] = binary ? 'application/octet-stream' : 'application/json';
    }
    const token = auth ? getAccessToken() : null;
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}${toQueryString(query)}`, {
        method,
        headers,
        body: binary || multipart ? body : JSON.stringify(body),
        // The API is on another origin; the refresh cookie only travels with "include".
        credentials: 'include',
        signal,
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      // Also what a CORS rejection looks like from script.
      throw new ApiError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Unable to connect. Check your internet connection and try again.',
      });
    }

    if (response.status === 204) return { data: null };

    const payload = await response.json().catch(() => null);

    // Every response from this backend carries the envelope. Anything else
    // means the URL points at a different server or a wrong path.
    if (typeof payload?.success !== 'boolean') {
      throw new ApiError({
        status: response.status,
        code: 'UNEXPECTED_RESPONSE',
        message: requestErrorMessage(response.status),
      });
    }

    if (!response.ok || payload.success === false) {
      throw new ApiError({
        status: response.status,
        code: payload?.error?.code ?? 'HTTP_ERROR',
        message: requestErrorMessage(response.status, payload?.error?.message),
        details: payload?.error?.details,
        requestId: payload?.requestId,
      });
    }

    return { data: payload?.data, meta: payload?.meta };
  }

  /** Issues a request and retries once after a refresh if the access token was rejected. */
  async function request(path, options = {}) {
    try {
      return await send(path, options);
    } catch (error) {
      const retryable =
        !baseUrl.endsWith('/platform') &&
        options.auth !== false &&
        error instanceof ApiError &&
        error.status === 401 &&
        REFRESHABLE.has(error.code);
      if (!retryable) throw error;

      try {
        await refreshOnce();
      } catch (refreshError) {
        notifyExpired();
        throw refreshError;
      }
      return send(path, options);
    }
  }

  function refreshOnce() {
    inflightRefresh ??= runExclusive(async () => {
      const { data } = await send('/auth/refresh', { method: 'POST', body: {}, auth: false });
      setAccessToken(data.accessToken);
      return data;
    }).finally(() => {
      inflightRefresh = null;
    });

    return inflightRefresh;
  }

  function runExclusive(task) {
    if (locks?.request) return locks.request(REFRESH_LOCK + baseUrl, task);
    return task();
  }

  function notifyExpired() {
    setAccessToken(null);
    for (const listener of listeners) listener();
  }

  return {
    request,
    refreshOnce,
    setAccessToken,
    getAccessToken,
    onSessionExpired,
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    post: (path, body = {}, options) => request(path, { ...options, method: 'POST', body }),
    patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
    delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
  };
}

/** Persists short-lived platform access tokens across reloads without sharing them with tenant clients. */
export function createSessionTokenStore({ storage, key, now = Date.now } = {}) {
  const target = storage ?? globalThis.localStorage;
  return {
    get() {
      try {
        const saved = JSON.parse(target?.getItem(key) ?? 'null');
        if (!saved?.token || !Number.isFinite(saved.expiresAt) || saved.expiresAt <= now()) {
          target?.removeItem(key);
          return null;
        }
        return saved.token;
      } catch {
        return null;
      }
    },
    set(token) {
      try {
        if (!token) {
          target?.removeItem(key);
          return;
        }
        const claims = decodeTokenClaims(token);
        if (!Number.isFinite(claims.exp)) return;
        target?.setItem(key, JSON.stringify({ token, expiresAt: claims.exp * 1000 }));
      } catch {
        // Storage may be unavailable in private browsing; the in-memory session still works.
      }
    },
  };
}

/** Drops empty values so filters left at "All" never reach the query string. */
export function toQueryString(query) {
  if (!query) return '';

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }

  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

/** Reads the session id claim so the UI can mark "this device" in the session list. */
export function decodeTokenClaims(token) {
  try {
    const [, payload] = token.split('.');
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json);
  } catch {
    return {};
  }
}
