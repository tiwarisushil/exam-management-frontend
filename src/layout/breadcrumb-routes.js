import { generatePath, matchPath } from 'react-router';
import { INDIVIDUAL_LOGIN_PATH } from '../config/individual-navigation.js';

import {
  GLOBAL_CURRICULUM_NAVIGATION,
  PLATFORM_NAVIGATION,
} from '../config/platform-navigation.js';

const curriculumGroup = { label: 'Global Curriculum' };

const platformRoutes = [
  ...PLATFORM_NAVIGATION.map(({ to, label }) => [to, label]),
  ...GLOBAL_CURRICULUM_NAVIGATION.map(({ to, label }) => [to, label, curriculumGroup]),
  ['/analytics/mocks/:id/results', 'Mock results'],
  ['/organisations/new', 'Create organisation', '/organisations'],
  ['/organisations/:id', 'Organisation analytics', '/organisations'],
  ['/individuals/:id', 'Individual analytics', '/individuals'],
  ['/individuals/:id/mocks/:mockExamId', 'Mock activity', '/individuals/:id'],
  ['/admin/subjects/:id', 'Subject details', '/admin/subjects'],
  ['/admin/subjects/:id/topics/:topicId', 'Topic details', '/admin/subjects'],
  ['/question-bank/new', 'New question', '/question-bank'],
  ['/question-bank/:id', 'Question details', '/question-bank'],
  ['/mock-exams/new', 'New mock exam', '/mock-exams'],
  ['/mock-exams/:id', 'Mock exam details', '/mock-exams'],
];

const staffRoutes = [
  ['/dashboard', 'Overview'],
  ['/admin', 'Overview'],
  ['/admin/overview/curriculum', 'Curriculum', '/admin'],
  ['/admin/overview/classes', 'Classes/Courses', '/admin'],
  ['/admin/overview/batches', 'Batches', '/admin'],
  ['/admin/overview/subjects', 'Subjects', '/admin'],
  ['/admin/overview/boards', 'Boards', '/admin'],
  ['/admin/overview/exams', 'Exams and mocks', '/admin'],
  ['/admin/overview/students', 'Students', '/admin'],
  ['/analytics', 'Analytics'],
  ['/analytics/students/:id', 'Student analytics', '/analytics'],
  ['/analytics/batch/:id', 'Batch analytics', '/analytics'],
  ['/analytics/class/:id', 'Class analytics', '/analytics'],
  ['/analytics/exam/:id', 'Exam analytics', '/analytics'],
  ['/analytics/mock/:id', 'Mock analytics', '/analytics'],
  ['/admin/overview/teachers', 'Teachers', '/admin'],
  ['/admin/overview/teachers/:id', 'Teacher analytics', '/admin/overview/teachers'],
  ['/admin/organisation', 'Organisation Settings'],
  ['/admin/teachers', 'Teachers'],
  ['/admin/teachers/:id', 'Teacher details', '/admin/teachers'],
  ['/admin/students', 'Students'],
  ['/admin/batches', 'Batches'],
  ['/admin/students/:id', 'Student details', '/admin/students'],
  ['/admin/moderators', 'Moderators'],
  ['/admin/moderators/:id', 'Moderator details', '/admin/moderators'],
  ['/admin/subjects', 'Subjects'],
  ['/admin/subjects/:id', 'Subject details', '/admin/subjects'],
  ['/admin/subjects/:id/topics/:topicId', 'Topic details', '/admin/subjects'],
  ['/admin/boards', 'Boards'],
  ['/admin/classes', 'Classes'],
  ['/admin/recycle-bin', 'Recycle Bin'],
  ['/admin/question-types', 'Question types'],
  ['/question-bank', 'Question Bank'],
  ['/question-bank/new', 'New question', '/question-bank'],
  ['/question-bank/:id', 'Question details', '/question-bank'],
  ['/topics', 'Topics'],
  ['/topics/:topicId/subtopics', 'Subtopics', '/topics'],
  ['/exams', 'Exams'],
  ['/exams/new', 'New exam', '/exams'],
  ['/exams/:id', 'Exam details', '/exams'],
  ['/mock-exams', 'Mock Exams'],
  ['/mock-exams/new', 'New mock exam', '/mock-exams'],
  ['/mock-exams/:id', 'Mock exam details', '/mock-exams'],
  ['/profile', 'Profile'],
];

function learnerRoutes() {
  return [
    ['/exam', 'Home'],
    ['/exam/exams', 'My Papers'],
    ['/exam/catalog', 'Mock Catalog'],
    ['/exam/ai-mock', 'AI Mock'],
    ['/exam/practice/new', 'Build a practice mock', '/exam/catalog'],
    ['/exam/practice/:id/paper', 'Practice paper', '/exam/exams'],
    ['/exam/academic-profile', 'Academic Profile'],
    ['/exam/results', 'Results'],
    ['/exam/analytics', 'My Analytics'],
    ['/exam/notifications', 'Notifications'],
    ['/exam/profile', 'Profile'],
    ['/exam/attempts/:attemptId/done', 'Attempt result', '/exam/exams'],
    ['/exam/attempts/:attemptId', 'Exam attempt', '/exam/exams'],
    ['/exam/mock/:mockExamId', 'Mock exam', '/exam/exams'],
    ['/exam/:examId', 'Exam', '/exam/exams'],
  ];
}

const authRoutes = [
  ['/', 'Home'],
  ['/login', 'Sign in'],
  ['/register', 'Create account', '/login'],
  ['/forgot-password', 'Forgot password', '/login'],
  ['/reset-password', 'Set a new password', '/login'],
];

export function buildBreadcrumbs({
  area,
  pathname,
  search,
  homePath,
  title,
  parentTitle,
  individual = false,
}) {
  if (area === 'platform-auth') {
    return [{ label: 'Home', href: '/' }, { label: 'Super Admin sign-in' }];
  }

  const routes = {
    platform: platformRoutes,
    staff: staffRoutes,
    learner: learnerRoutes(),
    auth: authRoutes,
  }[area];
  const home = homePath ?? (area === 'learner' ? '/exam' : '/');
  if (matchPath(home, pathname)) return [];

  const route = routes.find(([pattern]) => matchPath(pattern, pathname));
  const ancestors = [];

  for (let parent = route?.[2]; parent;) {
    if (typeof parent !== 'string') {
      ancestors.unshift(parent);
      break;
    }
    const [pattern, defaultLabel, next] = routes.find(([pattern]) => pattern === parent);
    const to = generatePath(pattern, matchPath(route[0], pathname).params);
    const label = parent === route[2] && parentTitle ? parentTitle : defaultLabel;
    const source = to.startsWith('/admin/overview/') && new URLSearchParams(search).get('source');
    const includeSource = source === 'mock_exam' || source === 'exam';
    if (to !== home) {
      ancestors.unshift(
        area === 'auth' && individual && to === '/login'
          ? { href: INDIVIDUAL_LOGIN_PATH, label }
          : { to: includeSource ? to + '?source=' + source : to, label },
      );
    }
    parent = next;
  }

  const root = {
    label: routes.find(([pattern]) => pattern === home)?.[1] ?? 'Home',
    ...(area === 'auth' && individual ? { href: '/' } : { to: home }),
  };

  if (
    area === 'platform' &&
    route?.[0] === '/analytics/mocks/:id/results' &&
    new URLSearchParams(search).get('days') === '30'
  ) {
    root.to = home + '?days=30';
  }
  return [root, ...ancestors, { label: title || route?.[1] || 'Page not found' }];
}
