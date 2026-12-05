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
  subjectId,
  includeArchived = false,
  enabled = true,
  search,
  limit = 100,
} = {}) {
  const params = {
    limit,
    sort: 'name',
    ...(subjectId ? { subjectId } : {}),
    ...(includeArchived ? {} : { isActive: true }),
    ...(search?.trim() ? { search: search.trim() } : {}),
  };

  return useQuery({
    queryKey: topicKeys.catalog(params),
    queryFn: async () => (await topicApi.list(params)).data,
    staleTime: 60_000,
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useTopicList(params) {
  return useQuery({
    queryKey: [...topicKeys.all, 'list', params],
    queryFn: () => topicApi.list({ sort: 'name', ...params }),
    placeholderData: keepPreviousData,
  });
}

function useTopicMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(
        [topicKeys.all, questionKeys.all, binKeys.all].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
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
