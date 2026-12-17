import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bundleDraft,
  bundlePayload,
  bundleRequestBody,
  publishingIssues,
} from '../src/pages/individual/bundle-editor.js';
import { buildBreadcrumbs } from '../src/layout/breadcrumb-routes.js';

test('bundle and category pages have their own platform navigation entries', () => {
  for (const [pathname, label] of [
    ['/bundles', 'Mock Test Bundles'],
    ['/exam-categories', 'Exam Categories'],
  ]) {
    assert.deepEqual(buildBreadcrumbs({ area: 'platform', pathname }), [
      { label: 'Overview', to: '/' },
      { label },
    ]);
  }
});

test('new bundle drafts can be saved without a price or tests but cannot publish', () => {
  const draft = bundleDraft({ name: '  Series  ' });
  const saved = bundlePayload(draft, 'draft');
  assert.equal(saved.name, 'Series');
  assert.equal(saved.status, 'draft');
  assert.equal(saved.amountMinor, 0);
  assert.equal(publishingIssues(saved, new Map()).length, 3);
});

test('bundle edits preserve order, trials, audience, categories and exact price', () => {
  const row = {
    name: 'JEE Series',
    amountMinor: 49995,
    description: 'Two papers',
    thumbnailUrl: '',
    classIds: ['class'],
    boardIds: ['board'],
    categoryIds: ['jee'],
    status: 'published',
    tests: [
      { mockId: 'b', trial: false },
      { mockId: 'a', trial: true },
    ],
  };
  const saved = bundlePayload(bundleDraft({ ...row, _id: 'id', protectedIds: ['a'] }), 'published');
  assert.deepEqual(saved, row);
  const titles = new Map([
    ['a', 'Algebra'],
    ['b', 'Calculus'],
  ]);
  assert.deepEqual(publishingIssues(saved, titles), []);
  for (const tests of [[row.tests[0]], [row.tests[1]]])
    assert.equal(publishingIssues({ ...saved, tests }, titles).length, 1);
  assert.equal(publishingIssues({ ...saved, amountMinor: 99 }, titles).length, 1);
  assert.equal(publishingIssues({ ...saved, amountMinor: 100 }, titles).length, 0);
  titles.delete('a');
  assert.equal(publishingIssues(saved, titles).length, 1);
});

test('only new thumbnails switch bundle saves to multipart and keep nested fields intact', async () => {
  const payload = bundlePayload(
    bundleDraft({
      name: 'JEE',
      categoryIds: ['jee'],
      tests: [{ mockId: 'physics', trial: true }],
      thumbnailUrl: 'https://example.com/old.png',
    }),
    'draft',
  );
  assert.equal(bundleRequestBody(payload), payload);
  const file = new File(['image'], 'new.png', { type: 'image/png' });
  const form = bundleRequestBody(payload, file);
  assert.deepEqual(JSON.parse(form.get('bundle')), { ...payload, thumbnailUrl: '' });
  assert.equal(form.get('thumbnail').name, 'new.png');
  assert.equal(await form.get('thumbnail').text(), 'image');
  assert.equal(payload.thumbnailUrl, 'https://example.com/old.png');
});
