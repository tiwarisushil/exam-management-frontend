import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export const PROFILE_KEY = ['profile'];

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/** Mirrors backend/src/config/permissions.js. */
export const PERMISSIONS = Object.freeze({
  USER_MANAGE: 'user:manage',
  SUBJECT_MANAGE: 'subject:manage',
  CLASS_READ: 'class:read',
  CLASS_MANAGE: 'class:manage',
  BOARD_READ: 'board:read',
  BOARD_MANAGE: 'board:manage',
  TOPIC_READ: 'topic:read',
  TOPIC_MANAGE: 'topic:manage',
  RECYCLE_BIN_MANAGE: 'recycle_bin:manage',
  QUESTION_READ: 'question:read',
  QUESTION_READ_ALL: 'question:read_all',
  QUESTION_WRITE: 'question:write',
  EXAM_MANAGE: 'exam:manage',
  EXAM_PUBLISH: 'exam:publish',
  EXAM_ASSIGN: 'exam:assign',
  MOCK_EXAM_MANAGE: 'mock_exam:manage',
  MOCK_EXAM_PUBLISH: 'mock_exam:publish',
  MOCK_EXAM_PUBLISH_OWN: 'mock_exam:publish_own',
  MOCK_EXAM_RESULTS_OWN: 'mock_exam:results_own',
  MOCK_EXAM_LANDING: 'mock_exam:landing',
  RESULT_READ_ALL: 'result:read_all',
  RESULT_READ_OWN: 'result:read_own',
  RESULT_PUBLISH: 'result:publish',
  ATTEMPT_TAKE: 'attempt:take',
  SETTINGS_MANAGE: 'settings:manage',
  REPORT_VIEW: 'report:view',
});

/** Where each role lands after login and on "/". */
export function homePathFor(user) {
  const permissions = new Set(user?.permissions ?? []);
  if (permissions.has(PERMISSIONS.ATTEMPT_TAKE) && ['student', 'individual'].includes(user?.role))
    return '/exam';
  if (permissions.has(PERMISSIONS.REPORT_VIEW)) return '/admin';
  if (user?.role === 'teacher' || user?.role === 'moderator') return '/dashboard';
  if (permissions.has(PERMISSIONS.EXAM_MANAGE)) return '/exams';
  return '/question-bank';
}
