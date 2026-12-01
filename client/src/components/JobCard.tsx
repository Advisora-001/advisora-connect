"use client";

import React from 'react';
import { Card, CardContent, Badge, Button } from '@/components/ui';
import { formatPrice } from '@/hooks/useSubscription';
import { BadgeVariant } from '@/components/ui/Badge';

interface JobCardProps {
  job: any;
  onViewProposals?: (jobId: string) => void;
}

const statusColors: Record<string, BadgeVariant> = {
  'Active': 'green',
  'Proposals Received': 'blue',
  'Hired': 'purple',
  'Closed': 'gray',
};

const timelineColors: Record<string, BadgeVariant> = {
  'ASAP': 'red',
  'Within 1 Week': 'orange',
  '1-2 Weeks': 'yellow',
  '1 Month': 'blue',
  '2+ Months': 'gray',
};

const getStatusVariant = (status: string): BadgeVariant => {
  return statusColors[status] || 'gray';
};

const getTimelineVariant = (timeline: string): BadgeVariant => {
  return timelineColors[timeline] || 'gray';
};

export function JobCard({ job, onViewProposals }: JobCardProps) {
  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardContent className="p-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <h3 className="text-lg font-bold text-[#1B2A4A]">{job.title}</h3>
              <Badge variant={getStatusVariant(job.status)} size="sm">
                {job.status}
              </Badge>
            </div>
            <p className="text-[#667085] mb-3 line-clamp-2">{job.description}</p>
            <div className="flex flex-wrap gap-4 text-sm text-[#667085]">
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 0111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {job.location}
              </span>
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011-1v-2a1 1 0 011-1h2a1 1 0 001 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l4.293 4.293a1 1 0 001.414-1.414l-7-7z" />
                </svg>
                {job.practiceArea}
              </span>
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <Badge variant={getTimelineVariant(job.timelineUrgency)} size="sm">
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
          <div className="md:w-auto md:flex-shrink-0 flex gap-2">
            {job.status === 'Active' || job.status === 'Proposals Received' ? (
              <Button
                onClick={() => onViewProposals?.(job._id)}
                variant="outline"
                size="sm"
              >
                View Proposals ({job.proposalsCount || 0})
              </Button>
            ) : job.status === 'Hired' ? (
              <Badge variant="success" size="md">Hired</Badge>
            ) : (
              <Badge variant="outline" size="md">Closed</Badge>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => window.open(`/jobs/${job._id}`, '_blank')}
            >
              View Details
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}