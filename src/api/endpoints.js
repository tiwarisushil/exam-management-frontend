import { api, API_BASE_URL, ApiError } from './client.js';
import { toQueryString } from './client-core.js';

/** One function per backend operation used by the workspace. */

export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials, { auth: false }),
  requestIndividualCode: (email) => api.post('/auth/otp/request', { email }, { auth: false }),
  registerIndividual: (payload) => api.post('/auth/register', payload, { auth: false }),
  individualGoogleUrl: (from) => API_BASE_URL + '/auth/google/start' + toQueryString({ from }),
  forgotPassword: (payload) => api.post('/auth/forgot-password', payload, { auth: false }),
  resetPassword: (payload) => api.post('/auth/reset-password', payload, { auth: false }),
  logout: () => api.post('/auth/logout'),
  logoutAll: () => api.post('/auth/logout-all'),
  sessions: () => api.get('/auth/sessions'),
  changePassword: (payload) => api.post('/auth/change-password', payload),
};

export const notificationApi = {
  list: (query) => api.get('/notifications', { query }),
  unreadCount: () => api.get('/notifications/unread-count'),
  markRead: (id) => api.post(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
};

export const profileApi = {
  get: () => api.get('/profile'),
  update: (payload) => api.patch('/profile', payload),
  subjects: () => api.get('/profile/subjects'),
  classes: () => api.get('/profile/classes'),
  batches: () => api.get('/profile/batches'),
};

export const questionApi = {
  list: (query, options) => api.get('/questions', { ...options, query }),
  library: (query, options) => api.get('/questions/library', { ...options, query }),
  stats: (query) => api.get('/questions/stats', { query }),
  get: (id) => api.get(`/questions/${id}`),
  create: (payload) => api.post('/questions', payload),
  generationAvailability: () => api.get('/questions/generation/status'),
  generate: (payload) => api.post('/questions/generate', payload),
  generationJob: (jobId) => api.get(`/questions/generate/${encodeURIComponent(jobId)}`),
  update: (id, payload) => api.patch(`/questions/${id}`, payload),
  deactivate: (id) => api.patch(`/questions/${id}`, { isActive: false }),
  remove: (id) => api.delete(`/questions/${id}`),
  reactivate: (id) => api.patch(`/questions/${id}`, { isActive: true }),
};

export const globalQuestionApi = {
  list: (query, options) => api.get('/global-bank/questions', { ...options, query }),
  curriculum: () => api.get('/global-bank/curriculum'),
  preview: (id, options) => api.get(`/global-bank/library/questions/${id}`, options),
};

export const individualPracticeApi = {
  topics: () => api.get('/practice/topics'),
  aiMockStatus: () => api.get('/practice/ai-mock/status'),
  generateAiMock: (payload) => api.post('/practice/ai-mock', payload),
  aiMockJob: (jobId) => api.get(`/practice/ai-mock/${encodeURIComponent(jobId)}`),
};

export const mediaApi = {
  status: () => api.get('/media/status'),
  uploadAuth: (query) => api.get('/media/upload-auth', { query }),
};

export const settingsApi = {
  questionTypes: () => api.get('/settings/question-types'),
  updateQuestionTypes: (enabledTypes) =>
    api.request('/settings/question-types', { method: 'PUT', body: { enabledTypes } }),
};

function subjectBody({ thumbnail, ...fields }) {
  if (!thumbnail) return fields;
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  form.set('thumbnail', thumbnail);
  return form;
}

export const subjectApi = {
  list: (query) => api.get('/subjects', { query }),
  suggestions: (query) => api.get('/subjects/suggestions', { query }),
  join: (id) => api.post(`/subjects/${id}/membership`),
  get: (id) => api.get(`/subjects/${id}`),
  create: (payload) => api.post('/subjects', subjectBody(payload)),
  update: (id, payload) => api.patch(`/subjects/${id}`, subjectBody(payload)),
  archive: (id) => api.patch(`/subjects/${id}`, { isActive: false }),
  remove: (id) => api.delete(`/subjects/${id}`),
  restore: (id) => api.patch(`/subjects/${id}`, { isActive: true }),
  teachers: (id) => api.get(`/subjects/${id}/teachers`),
  setTeachers: (id, teacherIds) =>
    api.request(`/subjects/${id}/teachers`, { method: 'PUT', body: { teacherIds } }),
};

export const boardApi = {
  list: (query) => api.get('/boards', { query }),
  create: (payload) => api.post('/boards', payload),
  update: (id, payload) => api.patch(`/boards/${id}`, payload),
  archive: (id) => api.patch(`/boards/${id}`, { isActive: false }),
  remove: (id) => api.delete(`/boards/${id}`),
  restore: (id) => api.patch(`/boards/${id}`, { isActive: true }),
};

export const topicApi = {
  suggest: (payload) => api.post('/topics/suggest', payload),
  bulk: (payload) => api.post('/topics/bulk', payload),
  list: (query) => api.get('/topics', { query }),
  get: (id) => api.get(`/topics/${id}`),
  create: (payload) => api.post('/topics', payload),
  update: (id, payload) => api.patch(`/topics/${id}`, payload),
  archive: (id) => api.patch(`/topics/${id}`, { isActive: false }),
  remove: (id) => api.delete(`/topics/${id}`),
  restore: (id) => api.patch(`/topics/${id}`, { isActive: true }),
};

export const classApi = {
  list: (query) => api.get('/classes', { query }),
  create: (payload) => api.post('/classes', payload),
  update: (id, payload) => api.patch(`/classes/${id}`, payload),
  archive: (id) => api.patch(`/classes/${id}`, { isActive: false }),
  remove: (id) => api.delete(`/classes/${id}`),
  restore: (id) => api.patch(`/classes/${id}`, { isActive: true }),
};

export const batchApi = {
  list: (query) => api.get('/batches', { query }),
  create: (name, classIds = []) => api.post('/batches', { name, classIds }),
  rename: (currentName, name, classIds) =>
    api.patch('/batches', { name, classIds }, { query: { name: currentName } }),
  remove: (name) => api.delete('/batches', { query: { name } }),
  updateStudents: (name, changes) =>
    api.request('/batches/students', { method: 'PUT', query: { name }, body: changes }),
  teachers: (name) => api.get('/batches/teachers', { query: { name } }),
  updateTeachers: (name, changes) =>
    api.request('/batches/teachers', { method: 'PUT', query: { name }, body: changes }),
};

export const userApi = {
  list: (query) => api.get('/users', { query }),
  get: (id) => api.get(`/users/${id}`),
  create: (payload) => api.post('/users', payload),
  bulkCreateStudents: (payload) => api.post('/users/bulk-students', payload),
  update: (id, payload) => api.patch(`/users/${id}`, payload),
  remove: (id) => api.delete(`/users/${id}`),
  sessions: (id) => api.get(`/users/${id}/sessions`),
  revokeSessions: (id) => api.post(`/users/${id}/revoke-sessions`),
  attemptHistory: (id, query) => api.get(`/users/${id}/attempt-history`, { query }),
};

export const adminApi = {
  overview: () => api.get('/admin/overview'),
  teachers: (query) => api.get('/admin/teachers', { query }),
  subjects: () => api.get('/admin/subjects'),
  classes: () => api.get('/admin/classes'),
  boards: () => api.get('/admin/boards'),
};

/** Deleted records: list them, bring them back, or remove them for good. */
export const recycleBinApi = {
  summary: () => api.get('/recycle-bin/summary'),
  list: (type, query) => api.get(`/recycle-bin/${type}`, { query }),
  restore: (type, id) => api.post(`/recycle-bin/${type}/${id}/restore`),
  purge: (type, id) => api.delete(`/recycle-bin/${type}/${id}`),
};

/** Student exam-day runtime (Redis-first attempts). */
export const attemptApi = {
  mine: (bundleId) => api.get('/attempts/mine', { query: bundleId ? { bundleId } : undefined }),
  catalog: () => api.get('/attempts/catalog'),
  myResults: () => api.get('/attempts/results/mine'),
  myAnalytics: (query) => api.get('/analytics', { query }),
  myStudentAnalytics: (query) => api.get('/attempts/analytics/mine', { query }),
  enrolMock: (mockExamId, bundleId) => api.post(`/attempts/mock/${mockExamId}/enrol`, { bundleId }),
  start: (examId) => api.post(`/attempts/${examId}/start`),
  startMock: (mockExamId, bundleId) => api.post(`/attempts/mock/${mockExamId}/start`, bundleId ? { bundleId } : {}),
  paper: (attemptId) => api.get(`/attempts/${attemptId}/paper`),
  saveAnswers: (attemptId, payload) =>
    api.request(`/attempts/${attemptId}/answers`, { method: 'PUT', body: payload }),
  submit: (attemptId, payload = {}) => api.post(`/attempts/${attemptId}/submit`, payload),
  integrityWarning: (attemptId, payload = {}) =>
    api.post(`/attempts/${attemptId}/integrity-warnings`, payload),
  status: (attemptId) => api.get(`/attempts/${attemptId}/status`),
  result: (attemptId) => api.get(`/attempts/${attemptId}/result`),
};

async function directRequest(path, token, method = 'GET', body) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success !== true) {
    throw new ApiError({
      status: response.status,
      code: payload?.error?.code ?? 'HTTP_ERROR',
      message: payload?.error?.message ?? `Request failed with status ${response.status}`,
      details: payload?.error?.details,
    });
  }
  return { data: payload.data };
}

export const directExamApi = {
  verify: (token, payload) =>
    api.post(`/direct-exams/${encodeURIComponent(token)}/verify`, payload, { auth: false }),
  start: (examId, token) => directRequest(`/direct-attempts/${examId}/start`, token, 'POST', {}),
};

export const directAttemptApi = {
  paper: (id, token) => directRequest(`/direct-attempts/${id}/paper`, token),
  saveAnswers: (id, payload, token) =>
    directRequest(`/direct-attempts/${id}/answers`, token, 'PUT', payload),
  submit: (id, payload, token) =>
    directRequest(`/direct-attempts/${id}/submit`, token, 'POST', payload),
  integrityWarning: (id, payload, token) =>
    directRequest(`/direct-attempts/${id}/integrity-warnings`, token, 'POST', payload),
  status: (id, token) => directRequest(`/direct-attempts/${id}/status`, token),
  result: (id, token) => directRequest(`/direct-attempts/${id}/result`, token),
};

function publicationBody({ thumbnail, audience }) {
  if (!thumbnail) return { audience };
  const form = new FormData();
  form.set('thumbnail', thumbnail);
  form.set('audience', JSON.stringify(audience));
  return form;
}

export const examApi = {
  list: (query) => api.get('/exams', { query }),
  summary: () => api.get('/exams/summary'),
  get: (id) => api.get(`/exams/${id}`),
  create: (payload) => api.post('/exams', payload),
  update: (id, payload) => api.patch(`/exams/${id}`, payload),
  setPaper: (id, paper) => api.request(`/exams/${id}/paper`, { method: 'PUT', body: paper }),
  randomPaperTopics: (id, filters, signal) =>
    api.post(`/exams/${id}/paper/random-topics`, filters, { signal }),
  randomPaperQuestions: (id, filters) => api.post(`/exams/${id}/paper/random-questions`, filters),
  assignments: (id) => api.get(`/exams/${id}/assignments`),
  setAssignments: (id, payload) =>
    api.request(`/exams/${id}/assignments`, { method: 'PUT', body: payload }),
  batches: () => api.get('/exams/batches'),
  publish: (id, publication) => api.post(`/exams/${id}/publish`, publicationBody(publication)),
  replaceThumbnail: (id, body) => api.request(`/exams/${id}/thumbnail`, { method: 'PUT', body }),
  unpublish: (id) => api.post(`/exams/${id}/unpublish`),
  remove: (id) => api.delete(`/exams/${id}`),
  results: (id, query) => api.get(`/exams/${id}/results`, { query }),
  publishResults: (id) => api.post(`/exams/${id}/publish-results`),
  /** CSV download — bypasses the JSON envelope client. */
  exportResults: async (id, query) => {
    const token = api.getAccessToken();
    const response = await fetch(
      `${API_BASE_URL}/exams/${id}/results/export${toQueryString(query)}`,
      {
        headers: {
          Accept: 'text/csv',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
      },
    );
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error?.message ?? `Export failed (${response.status})`);
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') ?? '';
    const match = /filename="([^"]+)"/.exec(disposition);
    return { blob, filename: match?.[1] ?? `exam-${id}-results.csv` };
  },
};

/** Practice papers — separate collection from scheduled exams. */
export const mockExamApi = {
  landing: () => api.get('/mock-exams/landing', { auth: false }),
  list: (query) => api.get('/mock-exams', { query }),
  get: (id) => api.get(`/mock-exams/${id}`),
  results: (id, query) => api.get(`/mock-exams/${id}/results`, { query }),
  exportResults: (id, batch, signal) =>
    api.get(`/mock-exams/${id}/results/export`, { query: { batch }, signal }),
  studentResults: (id, studentId, query) =>
    api.get(`/mock-exams/${id}/results/${studentId}`, { query }),
  create: (payload) => api.post('/mock-exams', payload),
  generate: (payload) => api.post('/mock-exams/generate', payload),
  regenerateQuestion: (id, payload) => api.post(`/mock-exams/${id}/questions/regenerate`, payload),
  update: (id, payload) => api.patch(`/mock-exams/${id}`, payload),
  setPaper: (id, paper) => api.request(`/mock-exams/${id}/paper`, { method: 'PUT', body: paper }),
  randomPaperTopics: (id, filters, signal) =>
    api.post(`/mock-exams/${id}/paper/random-topics`, filters, { signal }),
  randomPaperQuestions: (id, filters) =>
    api.post(`/mock-exams/${id}/paper/random-questions`, filters),
  publish: (id, publication) => api.post(`/mock-exams/${id}/publish`, publicationBody(publication)),
  replaceThumbnail: (id, body) =>
    api.request(`/mock-exams/${id}/thumbnail`, { method: 'PUT', body }),
  unpublish: (id) => api.post(`/mock-exams/${id}/unpublish`),
  setLanding: (id, payload) => api.patch(`/mock-exams/${id}/landing`, payload),
  remove: (id) => api.delete(`/mock-exams/${id}`),
};
