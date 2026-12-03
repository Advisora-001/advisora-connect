'use client';

import Link from 'next/link';
import { useProBonoApplication } from '@/hooks/useProBono';

const STATUS_LABELS: Record<string, string> = {
  submitted: 'Submitted - Under Review',
  under_review: 'Under Review',
  more_info_needed: 'More Information Needed',
  approved_consultation: 'Approved for Consultation',
  approved_limited: 'Approved for Limited Assistance',
  approved_representation: 'Approved for Representation',
  rejected: 'Not Approved',
  withdrawn: 'Withdrawn',
};

export default function ProBonoApplicationStatus({
  applicationId,
  token,
}: {
  applicationId: string;
  token: string;
}) {
  const { data, isLoading, isError } = useProBonoApplication(applicationId, token);
  const application = data?.application;

  return (
    <main className="min-h-screen bg-[#F5F7FA] px-4 py-16">
      <section className="mx-auto max-w-xl rounded-xl border border-[#E5EAF0] bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-[#1B2A4A]">Pro Bono Application Status</h1>
        {isLoading ? (
          <p className="mt-5 text-[#667085]">Loading your application status...</p>
        ) : isError || !application ? (
          <p className="mt-5 text-[#667085]" role="alert">
            This status link is invalid or has expired. Use the secure link in your confirmation email or contact the Advisora Impact team.
          </p>
        ) : (
          <>
            <p className="mt-6 text-sm text-[#667085]">Application reference: {applicationId}</p>
            <p className="mt-2 text-lg font-semibold text-[#00A6A6]">
              {STATUS_LABELS[application.status] || application.status}
            </p>
            <p className="mt-3 text-sm text-[#667085]">
              Submitted {new Date(application.submittedAt).toLocaleDateString()}
            </p>
          </>
        )}
        <Link href="/pro-bono" className="mt-8 inline-block font-semibold text-[#00A6A6] hover:underline">
          Return to Advisora Impact
        </Link>
      </section>
    </main>
  );
}
