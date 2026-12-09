/** Product naming in one place, so renaming the app is a one-line change. */
export const BRAND = Object.freeze({
  name: 'Exam Manager',
  wordmark: '/logoems.png',
  icon: '/emsfavicon.png',
  workspace: 'Teacher workspace',
  examApp: 'Exam hall',
});

export const DEFAULT_THEME_COLOR = '#ff9b60';

export function workspaceColor(color) {
  return !color || color.toLowerCase() === '#4f5fe8' ? DEFAULT_THEME_COLOR : color;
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
