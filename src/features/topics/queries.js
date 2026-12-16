import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { topicApi } from '../../api/endpoints.js';
import { binKeys } from '../recycle-bin/queries.js';
import { questionKeys } from '../questions/queries.js';

export const topicKeys = {
  all: ['topics'],
  catalog: (params) => ['topics', 'catalog', params],
  detail: (id) => ['topics', 'detail', id],
};

/** Topic catalog for pickers and the topics page; filtered by subject when set. */
export function useTopicCatalog({
  parentId,
  includeQuestionCounts,
  allPages = false,
  subjectId,
  includeArchived = false,
  enabled = true,
  search,
  limit = 100,
} = {}) {
  const params = {
    ...(parentId && { parentId }),
    ...(includeQuestionCounts && { includeQuestionCounts }),
    limit,
    sort: 'name',
    ...(subjectId ? { subjectId } : {}),
    ...(includeArchived ? {} : { isActive: true }),
    ...(search?.trim() ? { search: search.trim() } : {}),
  };

  return useQuery({
    queryKey: [...topicKeys.catalog(params), allPages],
    queryFn: async () => {
      const first = await topicApi.list(params);
      if (!allPages) return first.data;
      const rows = [...first.data];
      for (let page = 2; page <= first.meta?.totalPages; page++) {
        rows.push(...(await topicApi.list({ ...params, page })).data);
      }
      return rows;
    },
    staleTime: 60_000,
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useTopicList(params) {
  return useQuery({
    queryKey: [...topicKeys.all, 'list', params],
    queryFn: () => topicApi.list({ sort: 'name', ...params }),
    placeholderData: (previous, query) =>
      query?.queryKey[2]?.parentId === params.parentId &&
      query?.queryKey[2]?.subjectId === params.subjectId
        ? previous
        : undefined,
  });
}

export function useTopic(id, enabled) {
  return useQuery({
    queryKey: topicKeys.detail(id),
    queryFn: async () => (await topicApi.get(id)).data,
    enabled: Boolean(id) && enabled,
  });
}

function useTopicMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(
        [topicKeys.all, questionKeys.all, binKeys.all, ['practice-topics']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export function useBulkTopics() {
  return useTopicMutation(async (payload) => (await topicApi.bulk(payload)).data);
}

export function useParentTopics(subjectId) {
  return useQuery({
    queryKey: [...topicKeys.all, 'parents', subjectId],
    enabled: Boolean(subjectId),
    queryFn: async () => {
      const rows = [];
      for (let page = 1; ; page++) {
        const result = await topicApi.list({
          subjectId,
          parentId: 'root',
          isActive: true,
          limit: 100,
          page,
          sort: 'name',
        });
        rows.push(...result.data);
        if (page >= (result.meta?.totalPages ?? 1)) return rows;
      }
    },
  });
}

export function useSaveTopic(id) {
  return useTopicMutation(async (payload) =>
    id ? (await topicApi.update(id, payload)).data : (await topicApi.create(payload)).data,
  );
}

export function useDeleteTopic() {
  return useTopicMutation(async (id) => topicApi.remove(id));
}

export function useSetTopicActive() {
  return useTopicMutation(async ({ id, active }) =>
    active ? (await topicApi.restore(id)).data : (await topicApi.archive(id)).data,
  );
}
