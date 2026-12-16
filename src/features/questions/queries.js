import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { globalQuestionApi, profileApi, questionApi } from '../../api/endpoints.js';
import { binKeys } from '../recycle-bin/queries.js';

export const questionKeys = {
  all: ['questions'],
  list: (params) => ['questions', 'list', params],
  stats: (params) => ['questions', 'stats', params],
  detail: (id) => ['questions', 'detail', id],
};

export const subjectKeys = { mine: ['profile', 'subjects'] };

export function useQuestionList(params, { bank = 'organisation' } = {}) {
  const queryKey =
    bank === 'global'
      ? ['global-bank', 'questions', params]
      : questionKeys.list(bank === 'all' ? { ...params, bank } : params);
  const load =
    bank === 'global'
      ? globalQuestionApi.list
      : bank === 'all'
        ? questionApi.library
        : questionApi.list;
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => load(params, { signal }),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[0] === queryKey[0] &&
      previousQuery?.queryKey[2]?.bank === queryKey[2]?.bank
        ? keepPreviousData(previous)
        : undefined,
  });
}

export function useGlobalQuestionCurriculum(enabled) {
  return useQuery({
    queryKey: ['global-bank', 'curriculum'],
    queryFn: async () => (await globalQuestionApi.curriculum()).data,
    staleTime: 60_000,
    enabled,
  });
}

export function useQuestionStats(params = {}) {
  return useQuery({
    queryKey: questionKeys.stats(params),
    queryFn: async () => (await questionApi.stats(params)).data,
  });
}

export function useQuestion(id) {
  return useQuery({
    queryKey: questionKeys.detail(id),
    queryFn: async () => (await questionApi.get(id)).data,
    enabled: Boolean(id),
  });
}

export function useMySubjects({ enabled = true } = {}) {
  return useQuery({
    queryKey: subjectKeys.mine,
    queryFn: async () => (await profileApi.subjects()).data,
    staleTime: 5 * 60_000,
    enabled,
  });
}

/** Refresh question queries and topic totals after question edits. */
function useQuestionMutation(mutationFn) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (data?.id) queryClient.setQueryData(questionKeys.detail(data.id), data);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: questionKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['topics'] }),
      ]);
    },
  });
}

export function useCreateQuestion() {
  return useQuestionMutation(async (payload) => (await questionApi.create(payload)).data);
}

export function useUpdateQuestion(id) {
  return useQuestionMutation(async (payload) => (await questionApi.update(id, payload)).data);
}

/** Moves a question to the recycle bin. */
export function useDeleteQuestion(id) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => questionApi.remove(id),
    onSuccess: () => {
      // The deleted question's own detail would only come back as "not found".
      queryClient.removeQueries({ queryKey: questionKeys.detail(id) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['questions', 'list'] }),
        queryClient.invalidateQueries({ queryKey: ['questions', 'stats'] }),
        queryClient.invalidateQueries({ queryKey: ['topics'] }),
        queryClient.invalidateQueries({ queryKey: binKeys.all }),
      ]);
    },
  });
}

export function useSetQuestionActive(id) {
  return useQuestionMutation(async (active) =>
    active ? (await questionApi.reactivate(id)).data : (await questionApi.deactivate(id)).data,
  );
}
