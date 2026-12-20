import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { notificationKeys, notificationsApi } from '../api';
import type { AppNotification } from '../types';

/**
 * Read-state mutations. No optimistic writes — mutate → server success →
 * invalidate the list caches + the unread count (§36). Marking an
 * already-read notification is a backend no-op, never an error (§20).
 */
export function useMarkNotificationRead(): UseMutationResult<AppNotification, unknown, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['notifications', 'mark-read'],
    mutationFn: (notificationId: string) => notificationsApi.markRead(notificationId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: notificationKeys.lists() });
      void qc.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      void qc.invalidateQueries({ queryKey: notificationKeys.petUnseenAll() });
    },
  });
}

/** "تحديد الكل كمقروء" — all, or (`relationId`) one clinic / office relationship's alerts. */
export function useMarkAllNotificationsRead(
  relationId?: string,
): UseMutationResult<{ updated: number }, unknown, void> {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['notifications', 'mark-all-read', relationId ?? 'all'],
    mutationFn: () => notificationsApi.markAllRead(relationId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: notificationKeys.lists() });
      void qc.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      void qc.invalidateQueries({ queryKey: notificationKeys.petUnseenAll() });
    },
  });
}
