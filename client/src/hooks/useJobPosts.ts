"use client";

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { showToast } from '@/components/ui/Toaster';

// Types
export interface JobPost {
  _id: string;
  title: string;
  practiceArea: string;
  location: string;
  description: string;
  feeStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
  budgetRange: string;
  timelineUrgency: 'ASAP' | 'Within 1 Week' | '1-2 Weeks' | '1 Month' | '2+ Months';
  clientCategory?: string;
  clientId: string;
  status: 'Active' | 'Proposals Received' | 'Hired' | 'Closed';
  hiredProposalId?: string;
  hiredLawyerId?: string;
  proposalsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Proposal {
  _id: string;
  jobPostId: string;
  lawyerId: {
    _id: string;
    userId: { firstName: string; lastName: string; email: string };
    specialization?: string;
    city?: string;
    state?: string;
    yearsOfExperience?: number;
    rating?: number;
    reviewCount?: number;
    photo?: string;
    bio?: string;
    services?: Array<{ name: string; duration: number; price: number; type: string }>;
  };
  proposedFee: number;
  proposedStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
  turnaroundTime: 'ASAP' | '3-5 Days' | '1 Week' | '2 Weeks' | '1 Month';
  coverNote: string;
  status: 'pending' | 'under-review' | 'accepted' | 'declined' | 'withdrawn';
  leadFee: number;
  leadFeeStatus: 'unpaid' | 'paid' | 'failed';
  clientResponse?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateJobPostParams {
  title: string;
  practiceArea: 'Corporate' | 'Family' | 'Property/Real Estate' | 'Employment' | 'Litigation' | 'IP';
  location: string;
  description: string;
  feeStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
  budgetRange: string;
  timelineUrgency: 'ASAP' | 'Within 1 Week' | '1-2 Weeks' | '1 Month' | '2+ Months';
  clientCategory?: 'Individual' | 'Small Business' | 'Enterprise';
}

export interface SubmitProposalParams {
  proposedFee: number;
  proposedStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
  turnaroundTime: 'ASAP' | '3-5 Days' | '1 Week' | '2 Weeks' | '1 Month';
  coverNote: string;
}

export interface JobPostsResponse {
  count: number;
  total?: number;
  page?: number;
  pages?: number;
  jobPosts: JobPost[];
}

export interface ProposalsResponse {
  count: number;
  proposals: Proposal[];
}

// Query Keys
export const jobPostKeys = {
  all: ['jobPosts'] as const,
  myJobs: (status?: string) => [...jobPostKeys.all, 'myJobs', status] as const,
  public: (filters?: Record<string, any>) => [...jobPostKeys.all, 'public', filters] as const,
  detail: (id: string) => [...jobPostKeys.all, 'detail', id] as const,
  proposals: (jobId: string) => [...jobPostKeys.all, 'proposals', jobId] as const,
  myProposals: (status?: string) => [...jobPostKeys.all, 'myProposals', status] as const,
};

// Create Job Post
export function useCreateJobPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: CreateJobPostParams) => {
      const response = await api.post('/jobs', params) as { jobPost: JobPost };
      return response.jobPost;
    },
    onSuccess: () => {
      showToast.success('Legal job posted successfully!');
      queryClient.invalidateQueries({ queryKey: jobPostKeys.myJobs() });
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to post legal job');
    },
  });
}

// Get My Job Posts
export function useMyJobPosts(status?: string) {
  return useQuery({
    queryKey: jobPostKeys.myJobs(status),
    queryFn: async () => {
      const params = status ? `?status=${status}` : '';
      const response = await api.get(`/jobs/my-jobs${params}`) as JobPostsResponse;
      return response.jobPosts;
    },
    staleTime: 30 * 1000,
  });
}

// Get Single Job Post
export function useJobPost(id: string | null) {
  return useQuery({
    queryKey: jobPostKeys.detail(id || ''),
    queryFn: async () => {
      const response = await api.get(`/jobs/${id}`) as { jobPost: JobPost; proposals: Proposal[] };
      return response;
    },
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

// Get Public Job Posts (for lawyer job board)
export function usePublicJobPosts(filters?: Record<string, any>) {
  return useQuery({
    queryKey: jobPostKeys.public(filters),
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      Object.entries(filters || {}).forEach(([key, value]) => {
        if (value && value !== 'undefined') queryParams.set(key, String(value));
      });
      const query = queryParams.toString();
      const response = await api.get(`/jobs${query ? `?${query}` : ''}`) as JobPostsResponse & { total: number; page: number; pages: number };
      return response;
    },
    staleTime: 60 * 1000,
  });
}

// Submit Proposal
export function useSubmitProposal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ jobId, params }: { jobId: string; params: SubmitProposalParams }) => {
      const response = await api.post(`/jobs/${jobId}/proposals`, params) as { proposal: Proposal };
      return response.proposal;
    },
    onSuccess: (data, variables) => {
      showToast.success('Proposal submitted successfully!');
      queryClient.invalidateQueries({ queryKey: jobPostKeys.proposals(variables.jobId) });
      queryClient.invalidateQueries({ queryKey: jobPostKeys.myProposals() });
      queryClient.invalidateQueries({ queryKey: jobPostKeys.detail(variables.jobId) });
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to submit proposal');
    },
  });
}

// Get Job Proposals (client view)
export function useJobProposals(jobId: string | null) {
  return useQuery({
    queryKey: jobPostKeys.proposals(jobId || ''),
    queryFn: async () => {
      const response = await api.get(`/jobs/${jobId}/proposals`) as ProposalsResponse;
      return response.proposals;
    },
    enabled: !!jobId,
    staleTime: 30 * 1000,
  });
}

// Accept Proposal
export function useAcceptProposal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ jobId, proposalId }: { jobId: string; proposalId: string }) => {
      const response = await api.put(`/jobs/${jobId}/proposals/${proposalId}/accept`) as { proposal: Proposal; leadId: string };
      return response;
    },
    onSuccess: (data, variables) => {
      showToast.success('Proposal accepted!');
      queryClient.invalidateQueries({ queryKey: jobPostKeys.proposals(variables.jobId) });
      queryClient.invalidateQueries({ queryKey: jobPostKeys.detail(variables.jobId) });
      queryClient.invalidateQueries({ queryKey: jobPostKeys.myJobs() });
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to accept proposal');
    },
  });
}

// Decline Proposal
export function useDeclineProposal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ jobId, proposalId, response }: { jobId: string; proposalId: string; response?: string }) => {
      const result = await api.put(`/jobs/${jobId}/proposals/${proposalId}/decline`, { response }) as { proposal: Proposal };
      return result;
    },
    onSuccess: (data, variables) => {
      showToast.success('Proposal declined');
      queryClient.invalidateQueries({ queryKey: jobPostKeys.proposals(variables.jobId) });
      queryClient.invalidateQueries({ queryKey: jobPostKeys.detail(variables.jobId) });
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to decline proposal');
    },
  });
}

// Withdraw Proposal (lawyer)
export function useWithdrawProposal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ jobId, proposalId }: { jobId: string; proposalId: string }) => {
      const result = await api.put(`/jobs/${jobId}/proposals/${proposalId}/withdraw`) as { proposal: Proposal };
      return result;
    },
    onSuccess: (data, variables) => {
      showToast.success('Proposal withdrawn');
      queryClient.invalidateQueries({ queryKey: jobPostKeys.myProposals() });
      queryClient.invalidateQueries({ queryKey: jobPostKeys.proposals(variables.jobId) });
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to withdraw proposal');
    },
  });
}

// Get My Proposals (lawyer)
export function useMyProposals(status?: string) {
  return useQuery({
    queryKey: jobPostKeys.myProposals(status),
    queryFn: async () => {
      const params = status ? `?status=${status}` : '';
      const response = await api.get(`/jobs/my-proposals${params}`) as ProposalsResponse;
      return response.proposals;
    },
    staleTime: 30 * 1000,
  });
}

// Update Job Post
export function useUpdateJobPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, params }: { id: string; params: Partial<CreateJobPostParams> }) => {
      const response = await api.put(`/jobs/${id}`, params) as { jobPost: JobPost };
      return response.jobPost;
    },
    onSuccess: (data, variables) => {
      showToast.success('Job post updated');
      queryClient.invalidateQueries({ queryKey: jobPostKeys.myJobs() });
      queryClient.invalidateQueries({ queryKey: jobPostKeys.detail(variables.id) });
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to update job post');
    },
  });
}

// Close Job Post
export function useCloseJobPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.put(`/jobs/${id}/close`) as { jobPost: JobPost };
      return response.jobPost;
    },
    onSuccess: (data, variables) => {
      showToast.success('Job post closed');
      queryClient.invalidateQueries({ queryKey: jobPostKeys.myJobs() });
      queryClient.invalidateQueries({ queryKey: jobPostKeys.detail(variables) });
    },
    onError: (error: any) => {
      showToast.error(error.response?.data?.message || 'Failed to close job post');
    },
  });
}