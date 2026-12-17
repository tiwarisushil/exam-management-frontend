import { signInToReturn } from '../../config/individual-navigation.js';

const key = 'individual.pendingAction';
const ttl = 15 * 60 * 1000;
const param = 'continueAction';

export function actionLoginHref(location, action) {
  const params = new URLSearchParams(location.search);
  params.delete(param);
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  params.set(param, token);
  const search = '?' + params;
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({
        action,
        returnTo: location.pathname + search + location.hash,
        expires: Date.now() + ttl,
      }),
    );
  } catch {
    return signInToReturn(location);
  }
  return signInToReturn({ ...location, search });
}

// Only a click in this tab can authorize continuation. Never trust an action supplied by a URL.
export function takeLoginAction(location) {
  const { pathname, search, hash } = location;
  const params = new URLSearchParams(search);
  if (!params.has(param)) return null;
  params.delete(param);
  const clean = { pathname, search: params.toString() ? '?' + params : '', hash };
  try {
    const pending = JSON.parse(sessionStorage.getItem(key));
    if (pending?.returnTo === pathname + search + hash) {
      sessionStorage.removeItem(key);
      if (pending.expires > Date.now()) return { clean, action: pending.action };
    }
  } catch {
    // Browsing and manual actions still work if storage is unavailable.
  }
  return { clean };
}

export function bundleAction(bundle, mockId) {
  return mockId
    ? { type: 'start', mockId, bundleId: bundle.id }
    : {
        type: 'buy',
        bundleId: bundle.id,
        amount: bundle.amountMinor,
        tests: bundle.tests.map((t) => t.mockId),
      };
}
