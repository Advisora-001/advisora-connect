"use client";

import React, { useState } from 'react';
import { useLeadPaymentStatus, useInitializeLeadUnlock } from '@/hooks/useLeadPayments';
import { Button, Badge } from '@/components/ui';
import { showToast } from '@/components/ui/Toaster';

interface LeadUnlockCardProps {
  lead: {
    _id: string;
    status: string;
    paymentStatus: string;
    enquiryMessage: string;
    clientName: string;
    clientEmail: string;
    clientPhone?: string;
    leadFee?: number;
    createdAt: string;
    bookingContext?: any;
  };
  onLeadUnlocked?: () => void;
}

export function LeadUnlockCard({ lead, onLeadUnlocked }: LeadUnlockCardProps) {
  const { data: paymentStatus, isLoading } = useLeadPaymentStatus(lead._id);
  const { mutate: initializeUnlock } = useInitializeLeadUnlock();

  const isUnlocked = paymentStatus?.isUnlocked || false;
  const isPending = lead.status === 'pending';

  // Show locked state for pending leads that aren't unlocked
  if (!isPending || isUnlocked) {
    // Show unlocked contact details if unlocked
    if (isUnlocked && paymentStatus?.clientDetails) {
      const clientDetails = paymentStatus.clientDetails;
      return (
        <div className="mt-3 p-4 bg-[#ECFDF5] border border-[#5DBB63]/30 rounded-lg animate-fade-in">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-[#5DBB63]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span className="font-semibold text-[#166534]">Client Contact Details (Unlocked)</span>
            </div>
            <Badge variant="success" size="sm">Unlocked</Badge>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <p className="text-sm text-[#667085]">Name</p>
              <p className="font-medium text-[#1B2A4A]">{clientDetails.name}</p>
            </div>
            <div>
              <p className="text-sm text-[#667085]">Email</p>
              <p className="font-medium text-[#1B2A4A]">{clientDetails.email}</p>
            </div>
            {clientDetails.phone && (
              <div>
                <p className="text-sm text-[#667085]">Phone</p>
                <p className="font-medium text-[#1B2A4A]">{clientDetails.phone}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-[#667085]">Unlocked</p>
              <p className="font-medium text-[#1B2A4A]">
                {clientDetails.unlockedAt ? new Date(clientDetails.unlockedAt).toLocaleDateString() : 'Recently'}
              </p>
            </div>
          </div>
          {clientDetails.message && (
            <div className="mt-3 p-3 bg-white rounded-lg border border-[#E5EAF0]">
              <p className="text-sm text-[#667085]">Original Message:</p>
              <p className="text-sm text-[#1B2A4A] mt-1">{clientDetails.message}</p>
            </div>
          )}
        </div>
      );
    }
    return null;
  }

  const handleUnlockClick = () => {
    initializeUnlock(lead._id);
  };

  return (
    <div className="mt-3 p-4 bg-[#FEFCE8] border border-[#F59E0B]/30 rounded-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <svg className="w-5 h-5 text-[#F59E0B]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p className="font-semibold text-[#1B2A4A]">Unlock this enquiry</p>
            <p className="text-sm text-[#667085]">
              Pay ₦{(lead.leadFee || 5000).toLocaleString()} to view client contact details and respond
            </p>
          </div>
        </div>
        <Button
          onClick={handleUnlockClick}
          variant="primary"
          size="sm"
          className="flex-shrink-0"
          disabled={isLoading}
        >
          {isLoading ? 'Initializing...' : 'Unlock Now'}
        </Button>
      </div>
    </div>
  );
}

// Component for featured listing purchase
export function FeaturedListingCard({
  professionalId,
  isActive,
  endDate,
  onPurchase
}: {
  professionalId: string;
  isActive: boolean;
  endDate?: string;
  onPurchase: () => void;
}) {
  const [showModal, setShowModal] = useState(false);

  if (isActive && endDate) {
    const end = new Date(endDate);
    const isExpired = end < new Date();
    const daysLeft = Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

    return (
      <div className="border border-[#5DBB63]/30 rounded-xl p-4 bg-[#ECFDF5]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-[#5DBB63]" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span className="font-semibold text-[#166534]">Featured Listing</span>
          </div>
          <Badge variant="success" size="sm">{isExpired ? 'Expired' : 'Active'}</Badge>
        </div>
        <div className="mt-3 space-y-3">
          <div className="flex items-center gap-3">
            <svg className="w-5 h-5 text-[#5DBB63]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-[#1B2A4A]">
              {isExpired
                ? 'Listing has expired'
                : `${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining`}
            </span>
          </div>
          {!isExpired && (
            <Button variant="outline" onClick={() => setShowModal(true)} size="sm">
              Renew Featured Listing
            </Button>
          )}
          {isExpired && (
            <Button onClick={() => setShowModal(true)} size="sm">
              Reactivate Featured Listing
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="border border-[#E5EAF0] rounded-xl p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-[#F59E0B]" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          <span className="font-semibold text-[#1B2A4A]">Featured Listing</span>
        </div>
        <Badge variant="outline" size="sm">Inactive</Badge>
      </div>
      <div className="mt-3 space-y-3">
        <p className="text-sm text-[#667085]">
          Boost your visibility by appearing at the top of search results for 30 days.
        </p>
        <div className="flex items-center gap-2 text-sm">
          <svg className="w-4 h-4 text-[#5DBB63]" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          <span className="text-[#1B2A4A]">Priority placement in search results</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <svg className="w-4 h-4 text-[#5DBB63]" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          <span className="text-[#1B2A4A]">Clearly labeled as "Featured"</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <svg className="w-4 h-4 text-[#5DBB63]" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          <span className="text-[#1B2A4A]">30-day duration</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-[#F59E0B]">
          <span>₦20,000 / 30 days</span>
        </div>
        <Button onClick={onPurchase} size="sm" className="w-full">
          Purchase Featured Listing
        </Button>
      </div>
    </div>
  );
}