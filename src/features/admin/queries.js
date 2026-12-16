import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  adminApi,
  batchApi,
  boardApi,
  classApi,
  profileApi,
  settingsApi,
  subjectApi,
  userApi,
} from '../../api/endpoints.js';
import { binKeys } from '../recycle-bin/queries.js';
import { questionKeys } from '../questions/queries.js';

export const adminKeys = {
  all: ['admin'],
  overview: ['admin', 'overview'],
  teachers: (params) => ['admin', 'teachers', params],
  subjectMetrics: ['admin', 'subjects'],
};

export const subjectAdminKeys = {
  all: ['subjects'],
  catalog: (params) => ['subjects', 'catalog', params],
  detail: (id) => ['subjects', 'detail', id],
  teachers: (id) => ['subjects', 'teachers', id],
};

export const userKeys = {
  all: ['users'],
  list: (params) => ['users', 'list', params],
  detail: (id) => ['users', 'detail', id],
  sessions: (id) => ['users', 'sessions', id],
  attemptHistory: (id) => ['users', 'attempt-history', id],
};

export const settingKeys = { questionTypes: ['settings', 'question-types'] };

// ---------------------------------------------------------------- reads

export function useAdminOverview() {
  return useQuery({
    queryKey: adminKeys.overview,
    queryFn: async () => (await adminApi.overview()).data,
  });
}

export function useTeacherMetrics(params) {
  return useQuery({
    queryKey: adminKeys.teachers(params),
    queryFn: async () => adminApi.teachers(params),
    placeholderData: keepPreviousData,
  });
}

export function useSubjectMetrics() {
  return useQuery({
    queryKey: adminKeys.subjectMetrics,
    queryFn: async () => (await adminApi.subjects()).data,
  });
}

/** Active catalog for pickers; small enough to load in one page. */
export function useSubjectCatalog({ includeArchived = false, assignedOnly = false } = {}) {
  const params = { limit: 100, sort: 'code', ...(includeArchived ? {} : { isActive: true }) };
  return useQuery({
    queryKey: subjectAdminKeys.catalog({ ...params, assignedOnly }),
    queryFn: async () =>
      assignedOnly
        ? (await profileApi.subjects()).data.filter(
            (subject) => includeArchived || subject.isActive,
          )
        : (await subjectApi.list(params)).data,
    staleTime: 60_000,
  });
}

export function useSubject(id) {
  return useQuery({
    queryKey: subjectAdminKeys.detail(id),
    queryFn: async () => (await subjectApi.get(id)).data,
    enabled: Boolean(id),
  });
}

export function useSubjectSuggestions(params, enabled) {
  return useQuery({
    queryKey: ['subjects', 'suggestions', params],
    queryFn: () => subjectApi.suggestions(params),
    enabled,
  });
}

export function useSubjectTeachers(id) {
  return useQuery({
    queryKey: subjectAdminKeys.teachers(id),
    queryFn: async () => (await subjectApi.teachers(id)).data,
    enabled: Boolean(id),
  });
}

export function useUsers(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: async () => userApi.list(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useOrgBatches({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['batches'],
    queryFn: async () => (await batchApi.list()).data,
    enabled,
  });
}

export function useUser(id) {
  return useQuery({
    queryKey: userKeys.detail(id),
    queryFn: async () => (await userApi.get(id)).data,
    enabled: Boolean(id),
  });
}

export function useUserSessions(id) {
  return useQuery({
    queryKey: userKeys.sessions(id),
    queryFn: async () => (await userApi.sessions(id)).data,
    enabled: Boolean(id),
  });
}

export function useStudentAttemptHistory(id, { dateRange, enabled = true } = {}) {
  return useQuery({
    queryKey: [...userKeys.attemptHistory(id), dateRange],
    queryFn: async () => (await userApi.attemptHistory(id, dateRange)).data,
    enabled: Boolean(id) && enabled,
  });
}

export function useQuestionTypeSettings({ enabled = true } = {}) {
  return useQuery({
    queryKey: settingKeys.questionTypes,
    queryFn: async () => (await settingsApi.questionTypes()).data,
    staleTime: 5 * 60_000,
    enabled,
  });
}

// ---------------------------------------------------------------- writes

/**
 * Admin writes touch counts shown on several screens, so each one invalidates
 * the admin metrics plus the resource family it changed.
 */
function useAdminMutation(mutationFn, families = []) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(
        [adminKeys.all, ...families].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}

export function useCreateSubject() {
  return useAdminMutation(
    async (payload) => (await subjectApi.create(payload)).data,
    [subjectAdminKeys.all, ['profile', 'subjects']],
  );
}

export function useJoinSubject() {
  return useAdminMutation(
    async (id) => (await subjectApi.join(id)).data,
    [subjectAdminKeys.all, ['profile', 'subjects']],
  );
}

export function useUpdateSubject(id) {
  return useAdminMutation(
    async (payload) => (await subjectApi.update(id, payload)).data,
    [subjectAdminKeys.all],
  );
}

export function useSetSubjectActive(id) {
  return useAdminMutation(
    async (active) =>
      active ? (await subjectApi.restore(id)).data : (await subjectApi.archive(id)).data,
    [subjectAdminKeys.all],
  );
}

/**
 * Deletes refresh the lists but not the deleted record's own detail query,
 * which would only come back as "not found" while the page is still on screen.
 */
export function useDeleteSubject() {
  return useAdminMutation(
    async (id) => subjectApi.remove(id),
    [
      ['subjects', 'catalog'],
      ['subjects', 'suggestions'],
      ['profile', 'subjects'],
      ['users', 'list'],
      binKeys.all,
    ],
  );
}

export function useSetSubjectTeachers(id) {
  return useAdminMutation(
    async (teacherIds) => (await subjectApi.setTeachers(id, teacherIds)).data,
    [subjectAdminKeys.all, userKeys.all],
  );
}

export function useCreateUser() {
  return useAdminMutation(
    async (payload) => (await userApi.create(payload)).data,
    [userKeys.all, ['batches'], ['exams', 'batches']],
  );
}

export function useBulkCreateStudents() {
  return useAdminMutation(
    async (payload) => (await userApi.bulkCreateStudents(payload)).data,
    [userKeys.all, ['batches'], ['exams', 'batches']],
  );
}

export function useUpdateUser(id) {
  return useAdminMutation(
    async (payload) => (await userApi.update(id, payload)).data,
    [userKeys.all, subjectAdminKeys.all, ['batches'], ['exams', 'batches']],
  );
}

export function useDeleteUser() {
  return useAdminMutation(
    async (id) => userApi.remove(id),
    [
      ['users', 'list'],
      ['subjects', 'catalog'],
      ['batches'],
      ['exams', 'batches'],
      questionKeys.all,
      binKeys.all,
    ],
  );
}

export function useRevokeUserSessions(id) {
  return useAdminMutation(
    async () => (await userApi.revokeSessions(id)).data,
    [userKeys.sessions(id)],
  );
}

export function useUpdateQuestionTypes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (enabledTypes) => (await settingsApi.updateQuestionTypes(enabledTypes)).data,
    onSuccess: (data) => queryClient.setQueryData(settingKeys.questionTypes, data),
  });
}

// ---------------------------------------------------------------- boards

export const boardKeys = {
  all: ['boards'],
  catalog: (params) => ['boards', 'catalog', params],
  metrics: ['admin', 'boards'],
};

/** Board catalog for pickers and filters; small enough for one page. */
export function useBoardCatalog({ includeArchived = false, enabled = true } = {}) {
  const params = { limit: 100, sort: 'order code', ...(includeArchived ? {} : { isActive: true }) };
  return useQuery({
    queryKey: boardKeys.catalog(params),
    enabled,
    queryFn: async () => (await boardApi.list(params)).data,
    staleTime: 60_000,
  });
}

export function useBoardMetrics() {
  return useQuery({
    queryKey: boardKeys.metrics,
    queryFn: async () => (await adminApi.boards()).data,
  });
}

export function useSaveBoard(id) {
  return useAdminMutation(
    async (payload) =>
      id ? (await boardApi.update(id, payload)).data : (await boardApi.create(payload)).data,
    [boardKeys.all, questionKeys.all],
  );
}

export function useDeleteBoard() {
  return useAdminMutation(
    async (id) => boardApi.remove(id),
    [boardKeys.all, questionKeys.all, binKeys.all],
  );
}

export function useSetBoardActive() {
  return useAdminMutation(
    async ({ id, active }) =>
      active ? (await boardApi.restore(id)).data : (await boardApi.archive(id)).data,
    [boardKeys.all, questionKeys.all],
  );
}

// ---------------------------------------------------------------- classes

export const classKeys = {
  all: ['classes'],
  catalog: (params) => ['classes', 'catalog', params],
  metrics: ['admin', 'classes'],
  mine: ['profile', 'classes'],
};

/** Class catalog for pickers and filters; small enough for one page. */
export function useClassCatalog({
  includeArchived = false,
  enabled = true,
  assignedOnly = false,
} = {}) {
  const params = { limit: 100, sort: 'order code', ...(includeArchived ? {} : { isActive: true }) };
  return useQuery({
    queryKey: classKeys.catalog({ ...params, assignedOnly }),
    queryFn: async () =>
      assignedOnly
        ? (await profileApi.classes()).data.filter((item) => includeArchived || item.isActive)
        : (await classApi.list(params)).data,
    staleTime: 60_000,
    enabled,
  });
}

export function useClassMetrics() {
  return useQuery({
    queryKey: classKeys.metrics,
    queryFn: async () => (await adminApi.classes()).data,
  });
}

/** Classes the caller may tag questions with. */
export function useMyClasses() {
  return useQuery({
    queryKey: classKeys.mine,
    queryFn: async () => (await profileApi.classes()).data,
    staleTime: 5 * 60_000,
  });
}

export function useSaveClass(id) {
  return useAdminMutation(
    async (payload) =>
      id ? (await classApi.update(id, payload)).data : (await classApi.create(payload)).data,
    [classKeys.all],
  );
}

export function useDeleteClass() {
  return useAdminMutation(
    async (id) => classApi.remove(id),
    [classKeys.all, questionKeys.all, userKeys.all, binKeys.all],
  );
}

export function useSetClassActive() {
  return useAdminMutation(
    async ({ id, active }) =>
      active ? (await classApi.restore(id)).data : (await classApi.archive(id)).data,
    [classKeys.all],
  );
}
