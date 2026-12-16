export const DATE_OPTIONS = {
  exams: [
    ['scheduleStart', 'Scheduled start'],
    ['createdAt', 'Created'],
    ['publishedAt', 'Published'],
  ],
  mocks: [
    ['createdAt', 'Created'],
    ['publishedAt', 'Published'],
    ['startAt', 'Attempted'],
  ],
  accounts: [
    ['createdAt', 'Account created'],
    ['lastLoginAt', 'Last login'],
  ],
  attempts: [['startAt', 'Started']],
  questions: [
    ['createdAt', 'Created'],
    ['updatedAt', 'Last updated'],
  ],
  created: [['createdAt', 'Created']],
  deleted: [['deletedAt', 'Deleted']],
};

export function readDateRange(params) {
  return {
    dateField: params.get('dateField') || undefined,
    dateFrom: params.get('dateFrom') || undefined,
    dateTo: params.get('dateTo') || undefined,
  };
}

export function applyDateRange(params, changes) {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  next.delete('page');
  return next;
}
