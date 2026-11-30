"use client";

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { showToast } from '@/components/ui/Toaster';

// Types
export interface FeaturedListingStatus {
  isActive: boolean;
  startDate?: string;
  endDate?: string;
  amount: number;
}

export interface FeaturedListingPurchaseResponse {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
  amount: number;
}

export interface VerifyFeaturedListingResponse {
  success: boolean;
  message: string;
  isActive?: boolean;
  endDate?: string;
}

// Query Keys
export const featuredListingKeys = {
  all: ['featuredListings'] as const,
  status: (professionalId: string) => [...featuredListingKeys.all, 'status', professionalId] as const,
};

// Get featured listing status
export function useFeaturedListingStatus(professionalId: string | null) {
  return useQuery({
    queryKey: featuredListingKeys.status(professionalId || ''),
    queryFn: async () => {
      const response = await api.get(`/professionals/${professionalId}/featured-status`) as FeaturedListingStatus;
      return response;
    },
    enabled: !!professionalId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Initialize featured listing purchase
export function usePurchaseFeaturedListing() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (professionalId: string) => {
      const response = await api.post(`/professionals/${professionalId}/featured-purchase`) as FeaturedListingPurchaseResponse;
      return response;
    },
    onSuccess: (data) => {
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      }
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to initialize purchase');
    },
  });
}

// Verify featured listing purchase
export function useVerifyFeaturedListing() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ professionalId, reference }: { professionalId: string; reference: string }) => {
      const response = await api.post(`/professionals/${professionalId}/featured-verify`, { reference }) as VerifyFeaturedListingResponse;
      return response;
    },
    onSuccess: (data, variables) => {
      if (data.success) {
        showToast.success('Featured listing activated!');
        queryClient.invalidateQueries({ queryKey: featuredListingKeys.status(variables.professionalId) });
        queryClient.invalidateQueries({ queryKey: ['professionals'] });
      }
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Verification failed');
    },
  });
}