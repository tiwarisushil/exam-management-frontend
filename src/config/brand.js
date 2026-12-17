/** Product naming in one place, so renaming the app is a one-line change. */
export const BRAND = Object.freeze({
  name: 'Exam Manager',
  workspace: 'Teacher workspace',
  examApp: 'Exam hall',
});

export const DEFAULT_THEME_COLOR = '#ff9b60';

export const SMARTTEST = Object.freeze({ name: 'SmartTest', logoUrl: '/smarttest.png' });

export function workspaceColor(color) {
  return color?.toLowerCase() || DEFAULT_THEME_COLOR;
}

export const ROLE_LABELS = Object.freeze({
  admin: 'Organisation admin',
  teacher: 'Teacher',
  moderator: 'Moderator',
  student: 'Student',
  individual: 'Individual',
});

/** Roles that use the staff AppShell. Students use ExamShell under /exam. */
export const WORKSPACE_ROLES = new Set(['teacher', 'admin', 'moderator']);
