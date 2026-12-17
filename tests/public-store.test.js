import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publicStore } from '../src/pages/individual/public-store.js';

test('public catalogue keeps standalone mocks and prefers a shared trial over a locked listing', () => {
  const paper = { id: 'shared', duration: 15, marks: 10, subjectIds: ['s'] };
  const data = publicStore({
    subjects: [{ id: 's', name: 'Science' }],
    categories: [{ id: 'a' }],
    standalone: [{ id: 'free' }],
    series: [false, true, false].map((trial, id) => ({
      id,
      categoryIds: ['a'],
      tests: [{ ...paper, trial }, { id: 'locked' }],
    })),
  });
  assert.equal(data.mocks.length, 3);
  assert.equal(data.mocks.find((m) => m.id === 'free').locked, false);
  assert.equal(data.mocks.find((m) => m.id === 'locked').locked, true);
  const shared = data.mocks.find((m) => m.id === 'shared');
  assert.equal(shared.bundleId, 1);
  assert.equal(shared.canEnrol, false);
  assert.equal(shared.subjectIds[0].name, 'Science');
  assert.equal(data.bundles[0].tests[0].access, 'bundle_required');
  assert.equal(data.bundles[1].tests[0].access, 'trial');
});
