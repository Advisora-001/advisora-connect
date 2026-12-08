"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Wallet } from '@/types/api';

// ============================================
// Query Keys
// ============================================

export const walletKeys = {
  all: ['wallet'] as const,
  detail: (role?: 'professional' | 'lawyer') =>
    role ? [...walletKeys.all, 'detail', role] as const : [...walletKeys.all, 'detail'] as const,
};

// ============================================
// Queries
// ============================================

export function useWallet(role: 'professional' | 'lawyer' = 'professional', enabled = true) {
  return useQuery({
    queryKey: walletKeys.detail(role),
    queryFn: () => api.getWallet(role),
    enabled,
    staleTime: 30 * 1000, // 30 seconds
    select: (data) => data?.wallet,
  });
}

// ============================================
// Mutations
// ============================================

export function useRequestPayout(role: 'professional' | 'lawyer' = 'professional') {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (amount: number) => api.requestPayout(amount, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: walletKeys.detail(role) });
    },
  });
}