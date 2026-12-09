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

test('platform analytics details link to their directory and use the record name', () => {
  assert.deepEqual(
    buildBreadcrumbs({
      area: 'platform',
      pathname: '/individuals/123/mocks/456',
      title: 'Mock Exam 22',
      parentTitle: 'Asha Rao',
    }),
    [
      { label: 'Overview', to: '/' },
      { label: 'Individuals', to: '/individuals' },
      { label: 'Asha Rao', to: '/individuals/123' },
      { label: 'Mock Exam 22' },
    ],
  );
  assert.deepEqual(
    buildBreadcrumbs({
      area: 'platform',
      pathname: '/analytics/mocks/123/results',
      search: '?days=30',
      title: 'Geometry mock',
    }),
    [{ label: 'Overview', to: '/?days=30' }, { label: 'Geometry mock' }],
  );
  assert.deepEqual(
    buildBreadcrumbs({ area: 'platform', pathname: '/organisations/123', title: 'Demo Academy' }),
    [
      { label: 'Overview', to: '/' },
      { label: 'Organisations', to: '/organisations' },
      { label: 'Demo Academy' },
    ],
  );
  assert.deepEqual(
    buildBreadcrumbs({ area: 'platform', pathname: '/individuals/123', title: 'Asha Rao' }),
    [
      { label: 'Overview', to: '/' },
      { label: 'Individuals', to: '/individuals' },
      { label: 'Asha Rao' },
    ],
  );
  assert.deepEqual(buildBreadcrumbs({ area: 'platform', pathname: '/individuals/123' }).at(-1), {
    label: 'Individual analytics',
  });
});

test('staff analytics detail breadcrumbs link to the filtered list', () => {
  assert.deepEqual(
    buildBreadcrumbs({
      area: 'staff',
      homePath: '/admin',
      pathname: '/admin/overview/exams/123',
      search: '?source=mock_exam&page=2',
      title: 'Algebra mock',
    }),
    [
      { label: 'Overview', to: '/admin' },
      { label: 'Exams and mocks', to: '/admin/overview/exams?source=mock_exam' },
      { label: 'Algebra mock' },
    ],
  );
  for (const [view, label] of [
    ['students', 'Students'],
    ['teachers', 'Teachers'],
  ]) {
    assert.deepEqual(
      buildBreadcrumbs({
        area: 'staff',
        homePath: '/admin',
        pathname: '/admin/overview/' + view + '/123',
        title: 'Asha Rao',
      }).slice(1),
      [{ label, to: '/admin/overview/' + view }, { label: 'Asha Rao' }],
    );
  }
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
      { label: 'My papers', to: '/exam/exams' },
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
