import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ApiError,
  createApiClient,
  createSessionTokenStore,
  toQueryString,
} from '../src/api/client-core.js';

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const expired = () =>
  jsonResponse(401, { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Token expired' } });

/** Fake fetch that answers from a list of handlers and records every call. */
function fakeFetch(handler) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init, auth: init.headers.Authorization });
    return handler(url, init, calls.length);
  };
  return { impl, calls };
}

describe('api client', () => {
  it('restores a persisted platform token after reload and discards it after expiry', () => {
    const values = new Map();
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    };
    let now = 1_000_000;
    const token = `header.${btoa(JSON.stringify({ exp: now / 1000 + 60 }))}.signature`;
    const store = createSessionTokenStore({ storage, key: 'platform', now: () => now });
    store.set(token);

    assert.equal(
      createSessionTokenStore({ storage, key: 'platform', now: () => now }).get(),
      token,
    );
    now += 60_001;
    assert.equal(createSessionTokenStore({ storage, key: 'platform', now: () => now }).get(), null);
    assert.equal(storage.getItem('platform'), null);
  });

  it('unwraps the success envelope', async () => {
    const { impl } = fakeFetch(() =>
      jsonResponse(200, { success: true, data: [1, 2], meta: { total: 2 } }),
    );
    const api = createApiClient({ baseUrl: '/api/v1', fetchImpl: impl });

    assert.deepEqual(await api.get('/questions'), { data: [1, 2], meta: { total: 2 } });
  });

  it('raises ApiError with field errors stripped of the body prefix', async () => {
    const { impl } = fakeFetch(() =>
      jsonResponse(422, {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: [
            { field: 'body.stem', message: 'Required' },
            { field: 'body.options.1.text', message: 'Too short' },
          ],
        },
        requestId: 'req-1',
      }),
    );
    const api = createApiClient({ baseUrl: '', fetchImpl: impl });

    await assert.rejects(api.post('/questions', {}), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.code, 'VALIDATION_ERROR');
      assert.equal(error.requestId, 'req-1');
      assert.deepEqual(error.fieldErrors, { stem: 'Required', 'options.1.text': 'Too short' });
      return true;
    });
  });

  it('refreshes once and retries when the access token expired', async () => {
    const { impl, calls } = fakeFetch((url, init) => {
      if (url.endsWith('/auth/refresh')) {
        return jsonResponse(200, { success: true, data: { accessToken: 'fresh' } });
      }
      return init.headers.Authorization === 'Bearer fresh'
        ? jsonResponse(200, { success: true, data: 'ok' })
        : expired();
    });
    const api = createApiClient({ baseUrl: '', fetchImpl: impl });
    api.setAccessToken('stale');

    const result = await api.get('/profile');

    assert.equal(result.data, 'ok');
    assert.equal(api.getAccessToken(), 'fresh');
    assert.deepEqual(
      calls.map((call) => call.url),
      ['/profile', '/auth/refresh', '/profile'],
    );
  });

  it('shares one refresh between concurrent 401s, so the rotated session is never replayed', async () => {
    let refreshes = 0;
    const { impl } = fakeFetch(async (url, init) => {
      if (url.endsWith('/auth/refresh')) {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return jsonResponse(200, { success: true, data: { accessToken: 'fresh' } });
      }
      return init.headers.Authorization === 'Bearer fresh'
        ? jsonResponse(200, { success: true, data: url })
        : expired();
    });
    const api = createApiClient({ baseUrl: '', fetchImpl: impl });
    api.setAccessToken('stale');

    const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);

    assert.equal(refreshes, 1);
    assert.deepEqual(
      results.map((result) => result.data),
      ['/a', '/b', '/c'],
    );
  });

  it('runs the refresh inside the cross-tab lock when one is available', async () => {
    const lockNames = [];
    const locks = {
      request: async (name, task) => {
        lockNames.push(name);
        return task();
      },
    };
    const { impl } = fakeFetch(() =>
      jsonResponse(200, { success: true, data: { accessToken: 'fresh' } }),
    );
    const api = createApiClient({ baseUrl: '', fetchImpl: impl, locks });

    await api.refreshOnce();

    assert.deepEqual(lockNames, ['ems-refresh-session']);
  });

  it('sends an empty JSON body on refresh, as the backend validator requires', async () => {
    const { impl, calls } = fakeFetch(() =>
      jsonResponse(200, { success: true, data: { accessToken: 'fresh' } }),
    );
    const api = createApiClient({ baseUrl: '', fetchImpl: impl });

    await api.refreshOnce();

    assert.equal(calls[0].init.body, '{}');
    assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
    assert.equal(calls[0].auth, undefined);
    assert.equal(calls[0].init.credentials, 'include', 'cross-origin cookie must be sent');
  });

  it('flags a response that is not from this backend instead of a bare status', async () => {
    const { impl } = fakeFetch(() => jsonResponse(404, { error: 'Not found' }));
    const api = createApiClient({ baseUrl: 'http://localhost:4000/api/v1', fetchImpl: impl });

    await assert.rejects(api.post('/auth/login', {}), (error) => {
      assert.equal(error.code, 'UNEXPECTED_RESPONSE');
      assert.doesNotMatch(error.message, /localhost|VITE_API_BASE_URL/);
      assert.match(error.message, /Refresh/);
      return true;
    });
  });

  it('notifies listeners and clears the token when the refresh fails', async () => {
    const { impl } = fakeFetch((url) =>
      url.endsWith('/auth/refresh')
        ? jsonResponse(401, { success: false, error: { code: 'SESSION_REVOKED', message: 'no' } })
        : expired(),
    );
    const api = createApiClient({ baseUrl: '', fetchImpl: impl });
    api.setAccessToken('stale');

    let notified = 0;
    api.onSessionExpired(() => {
      notified += 1;
    });

    await assert.rejects(api.get('/profile'), { code: 'SESSION_REVOKED' });
    assert.equal(notified, 1);
    assert.equal(api.getAccessToken(), null);
  });

  it('does not try to refresh for permission errors', async () => {
    const { impl, calls } = fakeFetch(() =>
      jsonResponse(403, { success: false, error: { code: 'FORBIDDEN', message: 'nope' } }),
    );
    const api = createApiClient({ baseUrl: '', fetchImpl: impl });
    api.setAccessToken('token');

    await assert.rejects(api.get('/users'), { status: 403 });
    assert.equal(calls.length, 1);
  });

  it('turns network failures into a readable ApiError', async () => {
    const api = createApiClient({
      baseUrl: '',
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      },
    });

    await assert.rejects(api.get('/profile'), {
      code: 'NETWORK_ERROR',
      status: 0,
      message: /internet connection/,
    });
  });

  it('keeps support references and replaces technical errors with recovery steps', async () => {
    for (const [status, pattern] of [
      [500, /try again/],
      [413, /smaller file/],
      [504, /timed out/],
    ]) {
      const api = createApiClient({
        baseUrl: '',
        fetchImpl: async () =>
          jsonResponse(status, {
            success: false,
            requestId: 'ref',
            error: { message: 'internal detail' },
          }),
      });
      await assert.rejects(api.get('/profile'), { status, message: pattern, requestId: 'ref' });
    }
  });

  it('handles 204 responses without a body', async () => {
    const api = createApiClient({
      baseUrl: '',
      fetchImpl: async () => ({ ok: true, status: 204, json: async () => null }),
    });

    assert.deepEqual(await api.post('/auth/logout'), { data: null });
  });
});

describe('toQueryString', () => {
  it('drops empty filters and encodes the rest', () => {
    assert.equal(
      toQueryString({ page: 2, search: 'a b', type: '', subjectId: undefined, isActive: false }),
      '?page=2&search=a+b&isActive=false',
    );
    assert.equal(toQueryString({}), '');
    assert.equal(toQueryString(undefined), '');
  });
});
