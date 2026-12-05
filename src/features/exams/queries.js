import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { examApi } from '../../api/endpoints.js';
import { binKeys } from '../recycle-bin/queries.js';

export const examKeys = {
  all: ['exams'],
  list: (params) => ['exams', 'list', params],
  detail: (id) => ['exams', 'detail', id],
  assignments: (id) => ['exams', 'assignments', id],
  itemAnalysis: (id) => ['exams', 'item-analysis', id],
  participation: (id) => ['exams', 'participation', id],
  batches: ['exams', 'batches'],
  summary: ['exams', 'summary'],
};

export function useExams(params) {
  return useQuery({
    queryKey: examKeys.list(params),
    queryFn: async () => examApi.list(params),
    placeholderData: keepPreviousData,
  });
}

/** Counts by stage and the next published exams, for the moderator dashboard. */
export function useExamSummary() {
  return useQuery({
    queryKey: examKeys.summary,
    queryFn: async () => (await examApi.summary()).data,
  });
}

export function useExam(id) {
  return useQuery({
    queryKey: examKeys.detail(id),
    queryFn: async () => (await examApi.get(id)).data,
    enabled: Boolean(id),
  });
}

export function useExamAssignments(id) {
  return useQuery({
    queryKey: examKeys.assignments(id),
    queryFn: async () => (await examApi.assignments(id)).data,
    enabled: Boolean(id),
  });
}

export function useAssignableBatches({ enabled = true } = {}) {
  return useQuery({
    queryKey: examKeys.batches,
    queryFn: async () => (await examApi.batches()).data,
    staleTime: 60_000,
    enabled,
  });
}

/**
 * Every exam write returns the full exam detail (or assignments), so the cache
 * is primed directly and only lists and admin metrics are refetched.
 */
function useExamMutation(id, mutationFn, { detailFromResult = true } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (detailFromResult && data?.id) queryClient.setQueryData(examKeys.detail(data.id), data);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['exams', 'list'] }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        !detailFromResult && id && queryClient.invalidateQueries({ queryKey: examKeys.detail(id) }),
      ]);
    },
  });
}

export function useCreateExam() {
  return useExamMutation(null, async (payload) => (await examApi.create(payload)).data);
}

export function useUpdateExam(id) {
  return useExamMutation(id, async (payload) => (await examApi.update(id, payload)).data);
}

export function useSetExamPaper(id) {
  return useExamMutation(id, async (paper) => (await examApi.setPaper(id, paper)).data);
}

export function useSetExamAssignments(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await examApi.setAssignments(id, payload)).data,
    onSuccess: (data) => {
      queryClient.setQueryData(examKeys.assignments(id), data);
      // Readiness ("at least one student") lives on the detail.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: examKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: ['exams', 'list'] }),
      ]);
    },
  });
}

export function useDeleteExam(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => examApi.remove(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: examKeys.detail(id) });
      queryClient.removeQueries({ queryKey: examKeys.assignments(id) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['exams', 'list'] }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        queryClient.invalidateQueries({ queryKey: binKeys.all }),
      ]);
    },
  });
}

export function usePublishExam(id) {
  return useExamMutation(id, async () => (await examApi.publish(id)).data);
}

export function useUnpublishExam(id) {
  return useExamMutation(id, async () => (await examApi.unpublish(id)).data);
}

export const resultKeys = {
  list: (examId, params) => ['exams', examId, 'results', params],
};

export function useExamResults(examId, params) {
  return useQuery({
    queryKey: resultKeys.list(examId, params),
    queryFn: async () => examApi.results(examId, params),
    enabled: Boolean(examId),
    placeholderData: keepPreviousData,
  });
}

export function usePublishExamResults(examId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await examApi.publishResults(examId)).data,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['exams', examId, 'results'] }),
        queryClient.invalidateQueries({ queryKey: examKeys.detail(examId) }),
        queryClient.invalidateQueries({ queryKey: ['exams', 'list'] }),
      ]),
  });
}

export function useExportExamResults(examId) {
  return useMutation({
    mutationFn: async (query) => examApi.exportResults(examId, query),
  });
}

export function useSetApplicationsOpen(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (applicationsOpen) =>
      (await examApi.setApplicationsOpen(id, applicationsOpen)).data,
    onSuccess: (data) => {
      queryClient.setQueryData(examKeys.detail(id), (current) =>
        current ? { ...current, applicationsOpen: data.applicationsOpen } : current,
      );
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: examKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: examKeys.assignments(id) }),
      ]);
    },
  });
}

export function useExamItemAnalysis(examId, { enabled = true } = {}) {
  return useQuery({
    queryKey: examKeys.itemAnalysis(examId),
    queryFn: async () => (await examApi.itemAnalysis(examId)).data,
    enabled: Boolean(examId) && enabled,
  });
}

export function useExamParticipation(examId, { enabled = true } = {}) {
  return useQuery({
    queryKey: examKeys.participation(examId),
    queryFn: async () => (await examApi.participation(examId)).data,
    enabled: Boolean(examId) && enabled,
  });
}
