import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildBreadcrumbs } from '../src/layout/breadcrumb-routes.js';

test('platform curriculum details use the sidebar group and the subject name', () => {
  assert.deepEqual(
    buildBreadcrumbs({ area: 'platform', pathname: '/admin/subjects/123', title: 'Mathematics' }),
    [
      { label: 'Overview', to: '/' },
      { label: 'Global curriculum' },
      { label: 'Subjects', to: '/admin/subjects' },
      { label: 'Mathematics' },
    ],
  );
});

test('staff creation and detail URLs link to their list and role home', () => {
  assert.deepEqual(
    buildBreadcrumbs({ area: 'staff', homePath: '/dashboard', pathname: '/question-bank/new' }),
    [
      { label: 'Overview', to: '/dashboard' },
      { label: 'Question bank', to: '/question-bank' },
      { label: 'New question' },
    ],
  );
  assert.deepEqual(
    buildBreadcrumbs({ area: 'staff', homePath: '/admin', pathname: '/admin/teachers/123' }),
    [
      { label: 'Overview', to: '/admin' },
      { label: 'Teachers', to: '/admin/teachers' },
      { label: 'Teacher details' },
    ],
  );
});

test('learner practice and attempt results use the relevant navigation pages', () => {
  assert.deepEqual(
    buildBreadcrumbs({ area: 'learner', pathname: '/exam/practice/new', individual: true }),
    [
      { label: 'Home', to: '/exam' },
      { label: 'Mock catalog', to: '/exam/catalog' },
      { label: 'Build a practice mock' },
    ],
  );
  assert.deepEqual(
    buildBreadcrumbs({
      area: 'learner',
      pathname: '/exam/attempts/123/done',
      title: 'Practice paper',
    }),
    [
      { label: 'Home', to: '/exam' },
      { label: 'Results', to: '/exam/results' },
      { label: 'Practice paper' },
    ],
  );
});

test('auth trails link back to sign-in, and workspace roots omit a redundant trail', () => {
  assert.deepEqual(
    buildBreadcrumbs({ area: 'auth', pathname: '/reset-password', individual: true }),
    [
      { label: 'Home', href: '/' },
      { label: 'Sign in', href: '/login' },
      { label: 'Set a new password' },
    ],
  );
  assert.deepEqual(
    buildBreadcrumbs({ area: 'staff', homePath: '/admin', pathname: '/admin/' }),
    [],
  );
  assert.deepEqual(buildBreadcrumbs({ area: 'platform', pathname: '/' }), []);
  assert.deepEqual(buildBreadcrumbs({ area: 'learner', pathname: '/exam' }), []);
});
