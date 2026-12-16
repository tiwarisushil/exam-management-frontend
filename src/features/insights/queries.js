import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../api/client.js';

const get = async (path, query) => (await api.get('/insights' + path, { query })).data;

export function useStudentInsights(id, filters) {
  return useQuery({
    queryKey: ['insights', 'student', id ?? 'me', filters],
    queryFn: () => get(id ? '/students/' + id : '/me', filters),
    placeholderData: keepPreviousData,
  });
}

export function useGroupInsights(type, id, filters) {
  return useQuery({
    queryKey: ['insights', 'group', type, id, filters],
    queryFn: () => get(`/groups/${type}/${id}`, filters),
    placeholderData: keepPreviousData,
  });
}

export function usePaperInsights(kind, id, filters) {
  return useQuery({
    queryKey: ['insights', 'paper', kind, id, filters],
    queryFn: () => get(`/papers/${kind}/${id}`, filters),
    placeholderData: keepPreviousData,
  });
}

export function useInsightDirectory(kind, query, enabled = true) {
  return useQuery({
    queryKey: ['insights', 'directory', kind, query],
    queryFn: () => get('/' + kind, query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useInsightSettings() {
  return useQuery({ queryKey: ['insights', 'settings'], queryFn: () => get('/settings') });
}

export function useUpdateInsightSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body) => (await api.patch('/insights/settings', body)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ['insights'] }),
  });
}

export function useUpdatePassMark(kind, id) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (passPercent) =>
      (await api.patch(`/insights/papers/${kind}/${id}/pass-mark`, { passPercent })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ['insights'] }),
  });
}
