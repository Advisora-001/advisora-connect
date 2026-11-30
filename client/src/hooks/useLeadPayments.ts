"use client";

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { showToast } from '@/components/ui/Toaster';

// Types
export interface LeadPaymentStatus {
  leadId: string;
  status: string;
  paymentStatus: 'unpaid' | 'paid' | 'failed';
  leadFee: number;
  isUnlocked: boolean;
  clientDetails: {
    name: string;
    email: string;
    phone: string;
    message: string;
    unlockedAt?: string;
  };
}

export interface UnlockPaymentResponse {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
  amount: number;
}

export interface VerifyUnlockResponse {
  success: boolean;
  message: string;
  clientDetails?: {
    name: string;
    email: string;
    phone: string;
    message: string;
  };
}

// Query Keys
export const leadPaymentKeys = {
  all: ['leadPayments'] as const,
  status: (leadId: string) => [...leadPaymentKeys.all, 'status', leadId] as const,
};

// Get lead payment status
export function useLeadPaymentStatus(leadId: string | null) {
  return useQuery({
    queryKey: leadPaymentKeys.status(leadId || ''),
    queryFn: async () => {
      const response = await api.get(`/lead-payments/${leadId}/status`) as LeadPaymentStatus;
      return response;
    },
    enabled: !!leadId,
    staleTime: 30 * 1000, // 30 seconds
  });
}

// Initialize lead unlock payment
export function useInitializeLeadUnlock() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (leadId: string) => {
      const response = await api.post(`/lead-payments/${leadId}/unlock-payment`) as UnlockPaymentResponse;
      return response;
    },
    onSuccess: (data) => {
      // Redirect to Paystack checkout
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      }
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to initialize payment');
    },
  });
}

// Verify lead unlock payment
export function useVerifyLeadUnlock() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ leadId, reference }: { leadId: string; reference: string }) => {
      const response = await api.post(`/lead-payments/${leadId}/verify-unlock`, { reference }) as VerifyUnlockResponse;
      return response;
    },
    onSuccess: (data, variables) => {
      if (data.success) {
        showToast.success('Lead unlocked successfully!');
        queryClient.invalidateQueries({ queryKey: leadPaymentKeys.status(variables.leadId) });
        queryClient.invalidateQueries({ queryKey: ['leads'] });
      }
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Verification failed');
    },
  });
}

// Helper: Check if lead is unlocked
export function isLeadUnlocked(lead: { paymentStatus?: string; unlockedAt?: string }): boolean {
  return lead.paymentStatus === 'paid' && !!lead.unlockedAt;
}