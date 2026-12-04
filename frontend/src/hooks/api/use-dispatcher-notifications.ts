'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi, type NotificationItemDto } from '@/api/services/notifications.api';
import { useAuthStore } from '@/store/auth.store';

interface UseDispatcherNotificationsOptions {
  refetchInterval?: number | false;
  staleTime?: number;
  retry?: boolean | number;
}

export function useDispatcherNotifications(options?: UseDispatcherNotificationsOptions) {
  const user = useAuthStore((s) => s.user);

  const query = useQuery<NotificationItemDto[]>({
    queryKey: ['notifications', 'me', user?.userId],
    queryFn: () => notificationsApi.getMyNotifications(),
    enabled: !!user?.userId,
    staleTime: options?.staleTime ?? 20_000,
    refetchInterval: options?.refetchInterval !== undefined ? options.refetchInterval : 30_000,
    retry: options?.retry !== undefined ? options.retry : 1,
  });

  const notifications = query.data ?? [];
  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return {
    ...query,
    notifications,
    unreadCount,
  };
}

export function useMarkDispatcherNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (idOrCode: string | number) => notificationsApi.markAsRead(idOrCode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', 'me'] });
    },
  });
}

export function useMarkAllDispatcherNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (unreadItems: NotificationItemDto[]) => {
      if (unreadItems.length === 0) return { succeeded: 0, failed: 0 };
      const results = await Promise.allSettled(
        unreadItems.map((item) =>
          notificationsApi.markAsRead(item.id || item.notificationCode)
        )
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;
      if (succeeded === 0 && failed > 0) {
        throw new Error('Failed to mark notifications as read.');
      }
      return { succeeded, failed };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', 'me'] });
    },
  });
}
