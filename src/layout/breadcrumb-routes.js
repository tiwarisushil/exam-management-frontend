import { matchPath } from 'react-router';
import { INDIVIDUAL_LOGIN_PATH } from '../config/individual-navigation.js';

import {
  GLOBAL_CURRICULUM_NAVIGATION,
  PLATFORM_NAVIGATION,
} from '../config/platform-navigation.js';

const curriculumGroup = { label: 'Global curriculum' };

const platformRoutes = [
  ...PLATFORM_NAVIGATION.map(({ to, label }) => [to, label]),
  ...GLOBAL_CURRICULUM_NAVIGATION.map(({ to, label }) => [to, label, curriculumGroup]),
  ['/admin/subjects/:id', 'Subject details', '/admin/subjects'],
  ['/question-bank/new', 'New question', '/question-bank'],
  ['/question-bank/:id', 'Question details', '/question-bank'],
  ['/mock-exams/new', 'New mock exam', '/mock-exams'],
  ['/mock-exams/:id', 'Mock exam details', '/mock-exams'],
];

const staffRoutes = [
  ['/dashboard', 'Overview'],
  ['/admin', 'Overview'],
  ['/admin/organisation', 'Organisation settings'],
  ['/admin/teachers', 'Teachers'],
  ['/admin/teachers/:id', 'Teacher details', '/admin/teachers'],
  ['/admin/students', 'Students'],
  ['/admin/batches', 'Batches'],
  ['/admin/students/:id', 'Student details', '/admin/students'],
  ['/admin/moderators', 'Moderators'],
  ['/admin/moderators/:id', 'Moderator details', '/admin/moderators'],
  ['/admin/subjects', 'Subjects'],
  ['/admin/subjects/:id', 'Subject details', '/admin/subjects'],
  ['/admin/boards', 'Boards'],
  ['/admin/classes', 'Classes'],
  ['/admin/recycle-bin', 'Recycle bin'],
  ['/admin/question-types', 'Question types'],
  ['/question-bank', 'Question bank'],
  ['/question-bank/new', 'New question', '/question-bank'],
  ['/question-bank/:id', 'Question details', '/question-bank'],
  ['/topics', 'Topics'],
  ['/exams', 'Exams'],
  ['/exams/new', 'New exam', '/exams'],
  ['/exams/:id', 'Exam details', '/exams'],
  ['/mock-exams', 'Mock exams'],
  ['/mock-exams/new', 'New mock exam', '/mock-exams'],
  ['/mock-exams/:id', 'Mock exam details', '/mock-exams'],
  ['/profile', 'Profile'],
];

function learnerRoutes(individual) {
  return [
    ['/exam', 'Home'],
    ['/exam/exams', 'My papers'],
    ['/exam/catalog', individual ? 'Mock catalog' : 'Practice & apply'],
    ['/exam/practice/new', 'Build a practice mock', '/exam/catalog'],
    ['/exam/practice/:id/paper', 'Practice paper', '/exam/exams'],
    ['/exam/academic-profile', 'Academic profile'],
    ['/exam/results', 'Results'],
    ['/exam/notifications', 'Notifications'],
    ['/exam/profile', 'Profile'],
    ['/exam/attempts/:attemptId/done', 'Attempt result', '/exam/results'],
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

export function buildBreadcrumbs({ area, pathname, homePath, title, individual = false }) {
  if (area === 'platform-auth') {
    return [{ label: 'Home', href: '/' }, { label: 'Super Admin sign-in' }];
  }

  const routes = {
    platform: platformRoutes,
    staff: staffRoutes,
    learner: learnerRoutes(individual),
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
    const [to, label, next] = routes.find(([pattern]) => pattern === parent);
    if (to !== home) {
      ancestors.unshift(
        area === 'auth' && individual && to === '/login'
          ? { href: INDIVIDUAL_LOGIN_PATH, label }
          : { to, label },
      );
    }
    parent = next;
  }

  const root = {
    label: routes.find(([pattern]) => pattern === home)?.[1] ?? 'Home',
    ...(area === 'auth' && individual ? { href: '/' } : { to: home }),
  };

  return [root, ...ancestors, { label: title || route?.[1] || 'Page not found' }];
}
