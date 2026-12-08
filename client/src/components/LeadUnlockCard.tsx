"use client";

import { Button, Badge } from '@/components/ui';

// Component for featured listing purchase
export function FeaturedListingCard({
  isActive,
  endDate,
  onPurchase
}: {
  isActive: boolean;
  endDate?: string;
  onPurchase: () => void;
}) {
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
            <Button variant="outline" onClick={onPurchase} size="sm">
              Renew Featured Listing
            </Button>
          )}
          {isExpired && (
            <Button onClick={onPurchase} size="sm">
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
          <span className="text-[#1B2A4A]">Clearly labeled as &quot;Featured&quot;</span>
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