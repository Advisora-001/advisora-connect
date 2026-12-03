"use client";

import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import type { NotificationsResponse } from '@/types/api';
import { showToast } from '@/components/ui/Toaster';

// ============================================
// Query Keys
// ============================================

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (params?: { page?: number; limit?: number; unreadOnly?: boolean }) =>
    [...notificationKeys.all, 'list', params] as const,
  infinite: () => [...notificationKeys.all, 'infinite'] as const,
};

// ============================================
// Queries
// ============================================

export function useNotifications(params?: { page?: number; limit?: number; unreadOnly?: boolean }) {
  return useQuery({
    queryKey: notificationKeys.list(params),
    queryFn: () => api.getNotifications(params),
    refetchInterval: 30000, // Poll every 30 seconds
    staleTime: 10000, // 10 seconds
  });
}

// Infinite scroll version
export function useInfiniteNotifications(limit = 20) {
  return useInfiniteQuery<NotificationsResponse, Error>({
    queryKey: notificationKeys.infinite(),
    queryFn: ({ pageParam }) => api.getNotifications({ page: (pageParam as number) || 1, limit }),
    getNextPageParam: (lastPage) => (lastPage.pagination.hasMore ? lastPage.pagination.page + 1 : undefined),
    initialPageParam: 1,
    refetchInterval: 30000,
    staleTime: 10000,
  });
}

// ============================================
// Mutations
// ============================================

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids?: string[]) => api.markNotificationsRead(ids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
    onError: () => {
      showToast.error('Failed to update notifications. Please try again.');
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.deleteNotification(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useClearReadNotifications() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.clearReadNotifications(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}