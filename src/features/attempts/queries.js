import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { attemptApi, directAttemptApi } from '../../api/endpoints.js';

export const attemptKeys = {
  mine: ['attempts', 'mine'],
  catalog: ['attempts', 'catalog'],
  myResults: ['attempts', 'results', 'mine'],
  analytics: ['attempts', 'analytics'],
  paper: (id) => ['attempts', 'paper', id],
  status: (id) => ['attempts', 'status', id],
  result: (id) => ['attempts', 'result', id],
};

export function useMyExams(bundleId) {
  return useQuery({
    queryKey: bundleId ? [...attemptKeys.mine, bundleId] : attemptKeys.mine,
    queryFn: async () => (await attemptApi.mine(bundleId)).data,
  });
}

export function useExamCatalog({ enabled = true } = {}) {
  return useQuery({
    enabled,
    queryKey: attemptKeys.catalog,
    queryFn: async () => (await attemptApi.catalog()).data,
  });
}

export function useMyResults() {
  return useQuery({
    queryKey: attemptKeys.myResults,
    queryFn: async () => (await attemptApi.myResults()).data,
  });
}

export function useMyAnalytics(userId, isIndividual, params) {
  return useQuery({
    queryKey: [...attemptKeys.analytics, userId, isIndividual, params],
    queryFn: async () => {
      const load = isIndividual ? attemptApi.myAnalytics : attemptApi.myStudentAnalytics;
      return (await load(params)).data;
    },
    enabled: Boolean(userId),
    placeholderData: (previous, query) =>
      query?.queryKey[2] === userId && query.queryKey[3] === isIndividual ? previous : undefined,
    refetchInterval: ({ state }) =>
      state.data?.items.some(({ status }) => status === 'submitted') ? 8000 : false,
  });
}

export function useAttemptPaper(attemptId, { enabled = true, directToken } = {}) {
  return useQuery({
    queryKey: attemptKeys.paper(attemptId),
    queryFn: async () => (await (directToken ? directAttemptApi.paper(attemptId, directToken) : attemptApi.paper(attemptId))).data,
    enabled: Boolean(attemptId) && enabled,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useAttemptStatus(attemptId, { enabled = true, refetchInterval, directToken } = {}) {
  return useQuery({
    queryKey: attemptKeys.status(attemptId),
    queryFn: async () => (await (directToken ? directAttemptApi.status(attemptId, directToken) : attemptApi.status(attemptId))).data,
    enabled: Boolean(attemptId) && enabled,
    refetchInterval,
  });
}

export function useAttemptResult(attemptId, { enabled = true, directToken } = {}) {
  return useQuery({
    queryKey: attemptKeys.result(attemptId),
    queryFn: async () => (await (directToken ? directAttemptApi.result(attemptId, directToken) : attemptApi.result(attemptId))).data,
    enabled: Boolean(attemptId) && enabled,
  });
}

function invalidateStudentExamQueries(queryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: attemptKeys.mine }),
    queryClient.invalidateQueries({ queryKey: attemptKeys.catalog }),
    queryClient.invalidateQueries({ queryKey: attemptKeys.myResults }),
    queryClient.invalidateQueries({ queryKey: attemptKeys.analytics }),
  ]);
}

export function useStartAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (examId) => (await attemptApi.start(examId)).data,
    onSuccess: () => invalidateStudentExamQueries(queryClient),
  });
}

export function useStartMockAttempt(bundleId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mockExamId) => (await attemptApi.startMock(mockExamId,bundleId)).data,
    onSuccess: () => invalidateStudentExamQueries(queryClient),
  });
}

export function useEnrolMockExam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) => {
      const { mockId, bundleId } = typeof input === 'string' ? { mockId: input } : input;
      return (await attemptApi.enrolMock(mockId, bundleId)).data;
    },
    onSuccess: () => invalidateStudentExamQueries(queryClient),
  });
}

export function useSubmitAttempt(attemptId, directToken) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await (directToken ? directAttemptApi.submit(attemptId, payload, directToken) : attemptApi.submit(attemptId, payload))).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attemptKeys.mine });
      queryClient.invalidateQueries({ queryKey: attemptKeys.status(attemptId) });
      queryClient.invalidateQueries({ queryKey: attemptKeys.result(attemptId) });
      queryClient.invalidateQueries({ queryKey: attemptKeys.myResults });
      queryClient.invalidateQueries({ queryKey: attemptKeys.analytics });
    },
  });
}

export function useRecordIntegrityWarning(attemptId, directToken) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await (directToken ? directAttemptApi.integrityWarning(attemptId, payload, directToken) : attemptApi.integrityWarning(attemptId, payload))).data,
    onSuccess: (data) => {
      queryClient.setQueryData(attemptKeys.paper(attemptId), (current) =>
        current
          ? {
              ...current,
              integrityWarningCount: data.warningCount,
              integrityWarningLimit: data.warningLimit,
            }
          : current,
      );
      queryClient.invalidateQueries({ queryKey: attemptKeys.status(attemptId) });
      if (data.submitted || data.shouldSubmit) {
        queryClient.invalidateQueries({ queryKey: attemptKeys.mine });
        queryClient.invalidateQueries({ queryKey: attemptKeys.myResults });
        queryClient.invalidateQueries({ queryKey: attemptKeys.analytics });
      }
    },
  });
}
