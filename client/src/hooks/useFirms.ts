"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { showToast } from '@/components/ui/Toaster';

// Types
export interface FirmMember {
  _id: string;
  userId: string;
  professionalProfileId: string;
  role: 'owner' | 'admin' | 'member';
  invitedBy?: string;
  status: 'invited' | 'active' | 'removed';
  acceptedAt?: string;
  inviteExpires?: string;
  createdAt: string;
  user?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
  };
  professionalProfile?: {
    _id: string;
    specialization?: string;
    practiceAreas?: string[];
    city: string;
    state: string;
    verificationStatus: string;
    consultationFee?: number;
  };
}

export interface Firm {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  adminId: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  website?: string;
  logo?: string;
  subscriptionId?: string;
  plan?: {
    _id: string;
    key: string;
    name: string;
    firmPrice: { amount: number; currency: string };
    includedSeats: number;
    additionalSeatPrice: { amount: number; currency: string };
  };
  status: 'active' | 'suspended' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  memberCount?: number;
  members?: FirmMember[];
}

export interface FirmPlan {
  key: string;
  name: string;
  description: string;
  price: { amount: number; currency: string };
  firmPrice: { amount: number; currency: string };
  includedSeats: number;
  additionalSeatPrice: { amount: number; currency: string };
  entitlements: Record<string, boolean>;
  limits: {
    maxProfiles: number;
    maxServices: number;
    maxEnquiriesPerMonth: number;
  };
  isActive: boolean;
}

export interface CreateFirmData {
  name: string;
  professionalProfileId: string;
  planKey?: string;
}

export interface InviteMemberData {
  userId: string;
  professionalProfileId: string;
}

// Query Keys
export const firmKeys = {
  all: ['firms'] as const,
  lists: () => [...firmKeys.all, 'list'] as const,
  details: () => [...firmKeys.all, 'detail'] as const,
  detail: (id: string) => [...firmKeys.details(), id] as const,
  members: (firmId: string) => [...firmKeys.all, 'members', firmId] as const,
  plans: () => [...firmKeys.all, 'plans'] as const,
};

// Get my firms (owned + member)
export function useMyFirms() {
  return useQuery({
    queryKey: firmKeys.lists(),
    queryFn: async () => {
      const response = await api.get('/firms/mine') as { firms: Firm[] };
      return response.firms;
    },
    staleTime: 2 * 60 * 1000,
  });
}

// Get single firm with members
export function useFirm(firmId: string, enabled = true) {
  return useQuery({
    queryKey: firmKeys.detail(firmId),
    queryFn: async () => {
      const response = await api.get(`/firms/${encodeURIComponent(firmId)}`) as { firm: Firm };
      return response.firm;
    },
    enabled: enabled && !!firmId,
    staleTime: 2 * 60 * 1000,
  });
}

// Get firm members
export function useFirmMembers(firmId: string, enabled = true) {
  return useQuery({
    queryKey: firmKeys.members(firmId),
    queryFn: async () => {
      const response = await api.get(`/firms/${encodeURIComponent(firmId)}/members`) as { members: FirmMember[] };
      return response.members;
    },
    enabled: enabled && !!firmId,
    staleTime: 1 * 60 * 1000,
  });
}

// Get firm plans
export function useFirmPlans() {
  return useQuery({
    queryKey: firmKeys.plans(),
    queryFn: async () => {
      const response = await api.get('/subscriptions/plans') as { plans: FirmPlan[] };
      // Filter for firm plans only
      return response.plans.filter((p: FirmPlan) => p.key.startsWith('firm-') && p.isActive);
    },
    staleTime: 5 * 60 * 1000,
  });
}

// Create Firm
export function useCreateFirm() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateFirmData) => {
      const response = await api.post('/firms', data) as { firm: Firm };
      return response.firm;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: firmKeys.lists() });
      showToast.success(`Firm "${data.name}" created successfully!`);
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to create firm');
    },
  });
}

// Invite Firm Member
export function useInviteFirmMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ firmId, data }: { firmId: string; data: InviteMemberData }) => {
      const response = await api.post(`/firms/${encodeURIComponent(firmId)}/members`, data) as { member: FirmMember };
      return response.member;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: firmKeys.members(variables.firmId) });
      queryClient.invalidateQueries({ queryKey: firmKeys.detail(variables.firmId) });
      showToast.success('Invitation sent successfully!');
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to invite member');
    },
  });
}

// Accept Firm Invitation
export function useAcceptFirmInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (token: string) => {
      const response = await api.post('/firms/invitations/accept', { token }) as { member: FirmMember };
      return response.member;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: firmKeys.lists() });
      showToast.success('Firm invitation accepted!');
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to accept invitation');
    },
  });
}

// Remove Firm Member
export function useRemoveFirmMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ firmId, memberId }: { firmId: string; memberId: string }) => {
      const response = await api.delete(`/firms/${encodeURIComponent(firmId)}/members/${encodeURIComponent(memberId)}`) as { message: string };
      return response;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: firmKeys.members(variables.firmId) });
      queryClient.invalidateQueries({ queryKey: firmKeys.detail(variables.firmId) });
      showToast.success('Member removed successfully');
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to remove member');
    },
  });
}

// Format price helper
export function formatPrice(amount: number, currency = 'NGN'): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// Calculate firm monthly cost
export function calculateFirmMonthlyCost(
  plan: FirmPlan,
  totalMembers: number
): { baseCost: number; additionalCost: number; totalCost: number; additionalSeats: number } {
  const additionalSeats = Math.max(0, totalMembers - plan.includedSeats);
  const baseCost = plan.firmPrice.amount;
  const additionalCost = additionalSeats * plan.additionalSeatPrice.amount;
  return {
    baseCost,
    additionalCost,
    totalCost: baseCost + additionalCost,
    additionalSeats,
  };
}

// Get member role badge variant
export function getMemberRoleVariant(role: 'owner' | 'admin' | 'member'): 'default' | 'success' | 'info' | 'warning' {
  switch (role) {
    case 'owner': return 'success';
    case 'admin': return 'info';
    case 'member': return 'default';
    default: return 'default';
  }
}

// Get member status badge variant
export function getMemberStatusVariant(status: 'invited' | 'active' | 'removed'): 'default' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'active': return 'success';
    case 'invited': return 'warning';
    case 'removed': return 'danger';
    default: return 'default';
  }
}