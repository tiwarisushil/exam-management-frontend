import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { recycleBinApi } from '../../api/endpoints.js';
import { isPlatform } from '../../config/organisation.js';

export const binKeys = {
  all: ['recycle-bin'],
  summary: ['recycle-bin', 'summary'],
  list: (type, params) => ['recycle-bin', 'list', type, params],
};

/** The kinds of record the bin holds, in the order the tabs are shown. */
export const BIN_TABS = [
  { type: 'question', label: 'Questions' },
  { type: 'exam', label: 'Exams' },
  { type: 'mock_exam', label: 'Mock Exams' },
  { type: 'user', label: 'Users' },
  ...(isPlatform ? [{ type: 'organisation', label: 'Organisations' }] : []),
  { type: 'subject', label: 'Subjects' },
  { type: 'board', label: 'Boards' },
  { type: 'topic', label: 'Topics' },
  { type: 'class', label: 'Classes' },
];

export function useBinSummary() {
  return useQuery({
    queryKey: binKeys.summary,
    queryFn: async () => (await recycleBinApi.summary()).data,
  });
}

export function useBinItems(type, params) {
  return useQuery({
    queryKey: binKeys.list(type, params),
    queryFn: async () => recycleBinApi.list(type, params),
    placeholderData: keepPreviousData,
  });
}

/**
 * Restoring or removing something can change many screens (lists, counts, pickers), so
 * both refresh everything that is on screen instead of guessing which parts changed.
 */
function useBinMutation(mutationFn) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useRestoreBinItem() {
  return useBinMutation(async ({ type, id }) => (await recycleBinApi.restore(type, id)).data);
}

export function usePurgeBinItem() {
  return useBinMutation(async ({ type, id }) => recycleBinApi.purge(type, id));
}
