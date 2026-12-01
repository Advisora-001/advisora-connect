"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePublicJobPosts, useSubmitProposal } from '@/hooks/useJobPosts';
import { Button, Input, Select, Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, Skeleton, Alert, BadgeVariant } from '@/components/ui';
import { formatPrice } from '@/hooks/useSubscription';

const PRACTICE_AREAS = [
  { value: '', label: 'All Practice Areas' },
  { value: 'Corporate', label: 'Corporate Law' },
  { value: 'Family', label: 'Family Law' },
  { value: 'Property/Real Estate', label: 'Property/Real Estate' },
  { value: 'Employment', label: 'Employment Law' },
  { value: 'Litigation', label: 'Litigation' },
  { value: 'IP', label: 'Intellectual Property' },
];

const TIMELINES = [
  { value: '', label: 'All Timelines' },
  { value: 'ASAP', label: 'ASAP' },
  { value: 'Within 1 Week', label: 'Within 1 Week' },
  { value: '1-2 Weeks', label: '1-2 Weeks' },
  { value: '1 Month', label: '1 Month' },
  { value: '2+ Months', label: '2+ Months' },
];

const FEE_STRUCTURES = [
  { value: '', label: 'All Fee Structures' },
  { value: 'Flat Fee', label: 'Flat Fee' },
  { value: 'Hourly', label: 'Hourly' },
  { value: 'Retainer', label: 'Retainer' },
];

export default function JobBoardPage() {
  const [filters, setFilters] = useState({
    practiceArea: '',
    location: '',
    feeStructure: '',
    timeline: '',
  });
  const [page, setPage] = useState(1);
  const [proposalModal, setProposalModal] = useState<{ open: boolean; jobId: string; jobTitle: string } | null>(null);
  const [proposalForm, setProposalForm] = useState<{
    proposedFee: string;
    proposedStructure: 'Flat Fee' | 'Hourly' | 'Retainer';
    turnaroundTime: 'ASAP' | '3-5 Days' | '1 Week' | '2 Weeks' | '1 Month';
    coverNote: string;
  }>({
    proposedFee: '',
    proposedStructure: 'Flat Fee',
    turnaroundTime: '1 Week',
    coverNote: '',
  });
  const [proposalErrors, setProposalErrors] = useState<Record<string, string>>({});

  const { data, isLoading, isError } = usePublicJobPosts({ ...filters, page, limit: 10 });
  const { mutate: submitProposal, isPending: isSubmitting } = useSubmitProposal();

  const jobPosts = data?.jobPosts || [];
  const totalPages = data?.pages || 1;

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const openProposalModal = (jobId: string, jobTitle: string) => {
    setProposalModal({ open: true, jobId, jobTitle });
    setProposalForm({
      proposedFee: '',
      proposedStructure: 'Flat Fee',
      turnaroundTime: '1 Week',
      coverNote: '',
    });
    setProposalErrors({});
  };

  const closeProposalModal = () => {
    setProposalModal(null);
  };

  const validateProposalForm = () => {
    const newErrors: Record<string, string> = {};

    if (!proposalForm.proposedFee) newErrors.proposedFee = 'Proposed fee is required';
    else if (Number(proposalForm.proposedFee) < 5000) newErrors.proposedFee = 'Minimum fee is ₦5,000';

    if (!proposalForm.proposedStructure) newErrors.proposedStructure = 'Fee structure is required';

    if (!proposalForm.turnaroundTime) newErrors.turnaroundTime = 'Turnaround time is required';

    if (!proposalForm.coverNote.trim()) newErrors.coverNote = 'Cover note is required';
    else if (proposalForm.coverNote.length < 50) newErrors.coverNote = 'Cover note must be at least 50 characters';
    else if (proposalForm.coverNote.length > 500) newErrors.coverNote = 'Cover note must not exceed 500 characters';

    setProposalErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleProposalSubmit = async () => {
    if (!proposalModal) return;

    if (!validateProposalForm()) return;

    await submitProposal({
      jobId: proposalModal.jobId,
      params: {
        proposedFee: Number(proposalForm.proposedFee),
        proposedStructure: proposalForm.proposedStructure,
        turnaroundTime: proposalForm.turnaroundTime as any,
        coverNote: proposalForm.coverNote,
      },
    });

    closeProposalModal();
  };

  const timelineColors: Record<string, BadgeVariant> = {
    'ASAP': 'red',
    'Within 1 Week': 'orange',
    '1-2 Weeks': 'yellow',
    '1 Month': 'blue',
    '2+ Months': 'gray',
  };

  const statusColors: Record<string, BadgeVariant> = {
    'Active': 'green',
    'Proposals Received': 'blue',
    'Hired': 'purple',
    'Closed': 'gray',
  };

  if (isError) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <Alert variant="error" className="max-w-md">
          Failed to load job posts. Please try again later.
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-200px)] py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-[#1B2A4A] tracking-tight">
            Legal Job Board
          </h1>
          <p className="text-[#667085] mt-3 max-w-2xl">
            Browse open legal jobs and submit proposals. Filter by practice area, location, and timeline.
          </p>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <Select
                label="Practice Area"
                value={filters.practiceArea}
                onChange={(e) => handleFilterChange('practiceArea', e.target.value)}
                options={PRACTICE_AREAS}
              />
              <Input
                label="Location"
                placeholder="City, State"
                value={filters.location}
                onChange={(e) => handleFilterChange('location', e.target.value)}
              />
              <Select
                label="Fee Structure"
                value={filters.feeStructure}
                onChange={(e) => handleFilterChange('feeStructure', e.target.value)}
                options={FEE_STRUCTURES}
              />
              <Select
                label="Timeline"
                value={filters.timeline}
                onChange={(e) => handleFilterChange('timeline', e.target.value)}
                options={TIMELINES}
              />
              <Button onClick={() => { setFilters({ practiceArea: '', location: '', feeStructure: '', timeline: '' }); setPage(1); }} variant="outline">
                Clear Filters
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Job Posts */}
        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <JobPostSkeleton key={i} />
            ))}
          </div>
        ) : jobPosts.length === 0 ? (
          <Card className="text-center py-16">
            <Alert variant="info" className="max-w-md mx-auto">
              No legal jobs found matching your criteria. Try adjusting your filters.
            </Alert>
          </Card>
        ) : (
          <>
            <div className="space-y-4">
              {jobPosts.map((job: any) => (
                <JobPostCard
                  key={job._id}
                  job={job}
                  onSubmitProposal={openProposalModal}
                  timelineColors={timelineColors}
                  statusColors={statusColors}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <span className="text-sm text-[#667085]">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}

        {/* Proposal Modal */}
        {proposalModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={closeProposalModal}>
            <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <CardHeader className="p-6 border-b border-[#E5EAF0]">
                <div className="flex items-center justify-between">
                  <CardTitle>Submit Proposal</CardTitle>
                  <button onClick={closeProposalModal} className="text-[#94A3B8] hover:text-[#1B2A4A]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <CardDescription>For: {proposalModal.jobTitle}</CardDescription>
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                <div>
                  <Input
                    label="Proposed Fee (₦) *"
                    type="number"
                    name="proposedFee"
                    value={proposalForm.proposedFee}
                    onChange={(e) => setProposalForm((prev) => ({ ...prev, proposedFee: e.target.value }))}
                    placeholder="e.g., 50000"
                    min={5000}
                    step={1000}
                    error={proposalErrors.proposedFee}
                  />
                </div>
                <div>
                  <Select
                    label="Fee Structure *"
                    name="proposedStructure"
                    value={proposalForm.proposedStructure}
                    onChange={(e) => setProposalForm((prev) => ({ ...prev, proposedStructure: e.target.value as 'Flat Fee' | 'Hourly' | 'Retainer' }))}
                    options={[
                      { value: 'Flat Fee', label: 'Flat Fee' },
                      { value: 'Hourly', label: 'Hourly' },
                      { value: 'Retainer', label: 'Retainer' },
                    ]}
                    error={proposalErrors.proposedStructure}
                  />
                </div>
                <div>
                  <Select
                    label="Turnaround Time *"
                    name="turnaroundTime"
                    value={proposalForm.turnaroundTime}
                    onChange={(e) => setProposalForm((prev) => ({ ...prev, turnaroundTime: e.target.value as 'ASAP' | '3-5 Days' | '1 Week' | '2 Weeks' | '1 Month' }))}
                    options={[
                      { value: 'ASAP', label: 'ASAP' },
                      { value: '3-5 Days', label: '3-5 Days' },
                      { value: '1 Week', label: '1 Week' },
                      { value: '2 Weeks', label: '2 Weeks' },
                      { value: '1 Month', label: '1 Month' },
                    ]}
                    error={proposalErrors.turnaroundTime}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
                    Cover Note * <span className="text-[#94A3B8]">({proposalForm.coverNote.length}/500)</span>
                  </label>
                  <textarea
                    name="coverNote"
                    value={proposalForm.coverNote}
                    onChange={(e) => setProposalForm((prev) => ({ ...prev, coverNote: e.target.value }))}
                    placeholder="Explain why you're the right lawyer for this job. Highlight relevant experience, approach, and value you bring..."
                    rows={5}
                    maxLength={500}
                    className={`w-full px-4 py-3 rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6] ${proposalErrors.coverNote ? 'border-red-500 focus:ring-red-200 focus:border-red-500' : 'border-[#E5EAF0]'}`}
                  />
                  {proposalErrors.coverNote && <p className="mt-1.5 text-sm text-red-600" role="alert">{proposalErrors.coverNote}</p>}
                </div>

                <Alert variant="info" className="text-sm">
                  By submitting this proposal, you agree to pay a ₦5,000 lead fee if the client accepts your proposal.
                </Alert>

                <div className="flex justify-end gap-3 pt-4">
                  <Button variant="outline" onClick={closeProposalModal} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button onClick={handleProposalSubmit} disabled={isSubmitting} size="lg">
                    {isSubmitting ? 'Submitting...' : 'Submit Proposal'}
                  </Button>
                </div>
              </CardContent>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function JobPostCard({ job, onSubmitProposal, timelineColors, statusColors }: {
  job: any;
  onSubmitProposal: (jobId: string, jobTitle: string) => void;
  timelineColors: Record<string, string>;
  statusColors: Record<string, string>;
}) {
  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardContent className="p-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <h3 className="text-lg font-bold text-[#1B2A4A]">{job.title}</h3>
              <Badge variant={(statusColors[job.status] || 'bg-gray-100 text-gray-800').split(' ')[0] as any} size="sm">
                {job.status}
              </Badge>
            </div>
            <p className="text-[#667085] mb-3 line-clamp-2">{job.description}</p>
            <div className="flex flex-wrap gap-4 text-sm text-[#667085]">
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {job.location}
              </span>
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l4.293 4.293a1 1 0 001.414-1.414l-7-7z" />
                </svg>
                {job.practiceArea}
              </span>
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <Badge variant={(timelineColors[job.timelineUrgency] as BadgeVariant) || 'gray'} size="sm">
                  {job.timelineUrgency}
                </Badge>
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="font-semibold text-[#1B2A4A]">Budget: {job.budgetRange}</span>
              <span className="text-[#667085]">Fee: {job.feeStructure}</span>
              <span className="text-[#667085]">{job.proposalsCount || 0} proposal{job.proposalsCount !== 1 ? 's' : ''}</span>
            </div>
          </div>
          <div className="md:w-auto md:flex-shrink-0">
            <Button
              onClick={() => onSubmitProposal(job._id, job.title)}
              size="lg"
              className="w-full md:w-auto"
            >
              Submit Proposal
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function JobPostSkeleton() {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="space-y-3">
          <Skeleton variant="text" className="h-5 w-1/3" />
          <Skeleton variant="text" className="h-4 w-full" />
          <Skeleton variant="text" className="h-4 w-2/3" />
          <div className="flex gap-4">
            <Skeleton variant="text" className="h-4 w-32" />
            <Skeleton variant="text" className="h-4 w-32" />
          </div>
          <div className="flex gap-4">
            <Skeleton variant="text" className="h-4 w-24" />
            <Skeleton variant="text" className="h-4 w-24" />
          </div>
          <div className="mt-4 flex justify-end">
            <Skeleton variant="rectangular" className="h-10 w-32 rounded-lg" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}