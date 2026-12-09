import { slug, isIndividual, isPlatform } from '../config/organisation.js';
import { createApiClient, createSessionTokenStore } from './client-core.js';

export { ApiError, decodeTokenClaims } from './client-core.js';

/** Full backend URL including the API prefix, e.g. http://localhost:4000/api/v1. */
const root = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1').replace(
  /\/+$/,
  '',
);

export const API_BASE_URL = isPlatform
  ? root + '/platform/learning'
  : isIndividual
    ? root + '/individual'
    : root + '/orgs/' + encodeURIComponent(slug);

const platformTokenStore = createSessionTokenStore({ key: 'ems.platform.session' });
export const platformApi = createApiClient({
  baseUrl: root + '/platform',
  tokenStore: platformTokenStore,
});

export const api = createApiClient({
  baseUrl: API_BASE_URL,
  fetchImpl: (...args) => window.fetch(...args),
  locks: typeof navigator !== 'undefined' ? navigator.locks : undefined,
  ...(isPlatform && {
    tokenStore: platformTokenStore,
  }),
});

export const saasApi = createApiClient({ baseUrl: root + '/saas' });
