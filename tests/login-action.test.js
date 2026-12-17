import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  actionLoginHref,
  bundleAction,
  takeLoginAction,
} from '../src/pages/individual/login-action.js';
import { individualLoginDestination } from '../src/config/individual-navigation.js';

function fixture(t) {
  const data = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete globalThis.sessionStorage;
  });
  const location = { pathname: '/exam/bundles/1', search: '?test=abc', hash: '#tests' };
  const bundle = { id: '1', amountMinor: 9900, tests: [{ mockId: 'abc' }, { mockId: 'def' }] };
  return {
    location,
    bundle,
    redirect(action) {
      const login = new URL(actionLoginHref(location, action), 'https://example.test');
      const dest = new URL(individualLoginDestination(login.search), login);
      return { ...location, search: dest.search };
    },
  };
}
test('login continues only the selected action once and restores the original URL', (t) => {
  const { bundle, location, redirect } = fixture(t);
  for (const action of [bundleAction(bundle), bundleAction(bundle, 'abc')]) {
    const back = redirect(action);
    assert.equal(takeLoginAction({ ...back, pathname: '/exam/bundles/2' }).action, undefined);
    assert.deepEqual(takeLoginAction(back), { clean: location, action });
    assert.equal(takeLoginAction(back).action, undefined);
    assert.equal(takeLoginAction(location), null);
  }
});
test('expired or superseded login redirects cannot reopen checkout', (t) => {
  const { bundle, redirect } = fixture(t);
  const first = redirect(bundleAction(bundle));
  const second = redirect(bundleAction(bundle, 'abc'));
  assert.equal(takeLoginAction(first).action, undefined);
  const later = Date.now() + 16 * 60 * 1000;
  t.mock.method(Date, 'now', () => later);
  assert.equal(takeLoginAction(second).action, undefined);
});
