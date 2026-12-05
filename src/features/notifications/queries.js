import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notificationApi } from '../../api/endpoints.js';

export const notificationKeys = {
  all: ['notifications'],
  list: (query) => ['notifications', 'list', query],
  unread: ['notifications', 'unread-count'],
};

export function useNotifications(query = {}) {
  return useQuery({
    queryKey: notificationKeys.list(query),
    queryFn: async () => (await notificationApi.list(query)).data,
    refetchInterval: 60_000,
  });
}

export function useUnreadNotificationCount({ enabled = true } = {}) {
  return useQuery({
    queryKey: notificationKeys.unread,
    queryFn: async () => (await notificationApi.unreadCount()).data?.unreadCount ?? 0,
    enabled,
    refetchInterval: 45_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id) => (await notificationApi.markRead(id)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await notificationApi.markAllRead()).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
