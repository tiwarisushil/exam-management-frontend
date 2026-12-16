import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextSort, sortRows } from '../src/lib/sort.js';

test('a third click on the same header returns to the default order', () => {
  let state = null;
  state = nextSort(state, 'score', 'desc');
  assert.equal(state.direction, 'desc');
  state = nextSort(state, 'score', 'desc');
  assert.equal(state.direction, 'asc');
  assert.equal(nextSort(state, 'score', 'desc'), null);

  const initial = { key: 'proficiency', direction: 'asc' };
  const start = { ...initial, isDefault: true };
  state = nextSort(start, 'name', 'asc', initial);
  state = nextSort(state, 'name', 'asc', initial);
  assert.deepEqual(nextSort(state, 'name', 'asc', initial), start);

  // Clicking the default column skips the state that looks identical to the default.
  state = nextSort(start, 'proficiency', 'asc', initial);
  assert.equal(state.direction, 'desc');
  assert.deepEqual(nextSort(state, 'proficiency', 'asc', initial), start);
});

const rows = [
  { name: 'geometry', score: 0 },
  { name: 'Algebra', score: 58.33 },
  { name: 'arithmetic', score: null },
  { name: 'Addition', score: 0 },
];

test('numbers sort both ways and empty values stay last', () => {
  assert.deepEqual(
    sortRows(rows, (r) => r.score, 'asc').map((r) => r.name),
    ['geometry', 'Addition', 'Algebra', 'arithmetic'],
  );
  assert.deepEqual(
    sortRows(rows, (r) => r.score, 'desc').map((r) => r.name),
    ['Algebra', 'geometry', 'Addition', 'arithmetic'],
  );
});

test('text sorts without regard to case and ties keep their order', () => {
  assert.deepEqual(
    sortRows(rows, (r) => r.name, 'asc').map((r) => r.name),
    ['Addition', 'Algebra', 'arithmetic', 'geometry'],
  );
  assert.equal(sortRows(rows, null), rows);
});
