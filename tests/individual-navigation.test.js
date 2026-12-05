import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  individualLoginDestination,
  individualLoginHref,
} from '../src/config/individual-navigation.js';

test('the legacy login URL preserves a protected destination and reset notice', () => {
  const href = individualLoginHref({
    state: { from: '/exam/catalog?difficulty=hard', passwordReset: true },
  });
  const url = new URL(href, 'https://example.test');
  assert.equal(url.pathname, '/login');
  assert.equal(url.searchParams.get('passwordReset'), '1');
  assert.equal(individualLoginDestination(url.search), '/individual/exam/catalog?difficulty=hard');
});

test('Individual login only returns learners to exam routes in their workspace', () => {
  for (const from of [
    '',
    '//example.test',
    '/exam/../../platform',
    '/admin',
    '/exam/../register',
  ]) {
    assert.equal(individualLoginDestination(new URLSearchParams({ from })), '/individual/exam');
  }
});
