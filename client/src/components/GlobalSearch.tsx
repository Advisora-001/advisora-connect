"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useProfessionals } from '@/hooks/useProfessionals';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { Button, Input, Card, CardContent, Badge, Skeleton } from '@/components/ui';
import { formatPrice } from '@/hooks/useSubscription';

interface SearchResult {
  type: 'lawyer' | 'job' | 'article' | 'category';
  id: string;
  title: string;
  subtitle: string;
  description?: string;
  actionUrl: string;
  metadata?: Record<string, any>;
}

interface GlobalSearchProps {
  isOpen: boolean;
  onClose: () => void;
  onResultClick: (result: SearchResult) => void;
}

export function GlobalSearch({ isOpen, onClose, onResultClick }: GlobalSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch professionals for search
  const { data: professionalsData, isLoading: professionalsLoading } = useProfessionals({});
  const professionals = professionalsData?.professionals || [];

  // Search function
  const performSearch = useCallback((q: string): SearchResult[] => {
    if (!q.trim()) return [];

    const results: SearchResult[] = [];
    const lowerQuery = q.toLowerCase();

    // Search professionals
    professionals.forEach((prof: any) => {
      const name = `${prof.userId?.firstName || ''} ${prof.userId?.lastName || ''}`.toLowerCase();
      const practiceAreas = (prof.practiceAreas || []).join(' ').toLowerCase();
      const city = (prof.city || '').toLowerCase();
      const specialization = (prof.specialization || '').toLowerCase();

      if (
        name.includes(lowerQuery) ||
        practiceAreas.includes(lowerQuery) ||
        city.includes(lowerQuery) ||
        specialization.includes(lowerQuery)
      ) {
        results.push({
          type: 'lawyer',
          id: prof._id,
          title: `${prof.userId?.firstName || ''} ${prof.userId?.lastName || ''}`,
          subtitle: `${prof.specialization || prof.practiceAreas?.[0] || 'Lawyer'} • ${prof.city || ''}, ${prof.state || ''}`,
          description: prof.bio?.substring(0, 100),
          actionUrl: `/professionals/${prof._id}`,
          metadata: {
            verificationBadge: prof.verificationBadge,
            rating: prof.rating,
            reviewCount: prof.reviewCount,
            consultationFee: prof.consultationFee,
          },
        });
      }
    });

    // Search categories
    const categories = [
      { key: 'corporate', label: 'Corporate Law', description: 'Business formation, contracts, M&A' },
      { key: 'family', label: 'Family Law', description: 'Divorce, custody, adoption' },
      { key: 'property', label: 'Property/Real Estate Law', description: 'Leases, purchases, disputes' },
      { key: 'employment', label: 'Employment Law', description: 'Contracts, disputes, compliance' },
      { key: 'litigation', label: 'Litigation', description: 'Court representation, disputes' },
      { key: 'ip', label: 'Intellectual Property', description: 'Trademarks, patents, copyrights' },
    ];

    categories.forEach((cat) => {
      if (cat.label.toLowerCase().includes(lowerQuery) || cat.description.toLowerCase().includes(lowerQuery)) {
        results.push({
          type: 'category',
          id: cat.key,
          title: cat.label,
          subtitle: cat.description,
          actionUrl: `/professionals?practiceArea=${cat.key}`,
        });
      }
    });

    // Search help articles
    const articles = [
      { key: 'how-to-choose-lawyer', title: 'How to Choose the Right Lawyer', category: 'Getting Started' },
      { key: 'consultation-fees', title: 'Understanding Consultation Fees', category: 'Pricing' },
      { key: 'booking-process', title: 'How Booking Works', category: 'Getting Started' },
      { key: 'verification-process', title: 'Lawyer Verification Process', category: 'Trust & Safety' },
      { key: 'subscription-plans', title: 'Subscription Plans Explained', category: 'For Lawyers' },
    ];

    articles.forEach((article) => {
      if (article.title.toLowerCase().includes(lowerQuery) || article.category.toLowerCase().includes(lowerQuery)) {
        results.push({
          type: 'article',
          id: article.key,
          title: article.title,
          subtitle: article.category,
          actionUrl: `/help/${article.key}`,
        });
      }
    });

    return results.slice(0, 8);
  }, [professionals]);

  const results = performSearch(query);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        onResultClick(results[selectedIndex]);
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, results, selectedIndex, onClose, onResultClick]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setSelectedIndex(0);
      // Load recent searches from localStorage
      const stored = localStorage.getItem('advisora_recent_searches');
      if (stored) setRecentSearches(JSON.parse(stored));
    }
  }, [isOpen]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setSelectedIndex(0);
  };

  const handleResultClick = (result: SearchResult) => {
    // Save to recent searches
    if (query.trim()) {
      const newRecent = [query.trim(), ...recentSearches.filter(s => s !== query.trim())].slice(0, 5);
      setRecentSearches(newRecent);
      localStorage.setItem('advisora_recent_searches', JSON.stringify(newRecent));
    }
    onResultClick(result);
    onClose();
  };

  const handleRecentClick = (recent: string) => {
    setQuery(recent);
    const result = performSearch(recent)[0];
    if (result) {
      onResultClick(result);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-16 px-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Search Panel */}
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#E5EAF0] overflow-hidden animate-slide-down">
        {/* Input */}
        <div className="p-4 border-b border-[#E5EAF0]">
          <div className="relative">
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 7v.01" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={handleInputChange}
              placeholder="Search lawyers, practice areas, articles... (⌘K)"
              className="w-full pl-12 pr-4 py-3 bg-[#F5F7FA] border-0 rounded-xl text-lg text-[#1B2A4A] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:bg-white"
              autoComplete="off"
              aria-label="Global search"
              aria-expanded="true"
              aria-controls="search-results"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-[#1B2A4A] transition-colors"
                aria-label="Clear search"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
            <kbd className="absolute right-12 top-1/2 -translate-y-1/2 px-2 py-0.5 text-xs bg-[#E5EAF0] text-[#667085] rounded" aria-hidden="true">⌘K</kbd>
          </div>
        </div>

        {/* Results */}
        <div id="search-results" className="max-h-[60vh] overflow-y-auto" role="listbox" aria-label="Search results">
          {query.trim() ? (
            results.length > 0 ? (
              <>
                <div className="px-4 py-2 border-b border-[#E5EAF0]">
                  <p className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wide">Results</p>
                </div>
                <div className="divide-y divide-[#E5EAF0]" role="listbox">
                  {results.map((result, index) => (
                    <button
                      key={`${result.type}-${result.id}`}
                      onClick={() => handleResultClick(result)}
                      className={`
                        w-full px-4 py-4 text-left transition-colors
                        ${index === selectedIndex ? 'bg-[#EFF6FF]' : 'hover:bg-[#F5F7FA]'}
                      `}
                      role="option"
                      aria-selected={index === selectedIndex}
                    >
                      <div className="flex items-start gap-3">
                        {/* Icon */}
                        <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center">
                          {result.type === 'lawyer' && (
                            <div className="w-10 h-10 bg-[#00A6A6]/10 text-[#00A6A6] rounded-xl flex items-center justify-center">
                              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                                <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10z" clipRule="evenodd" />
                              </svg>
                            </div>
                          )}
                          {result.type === 'category' && (
                            <div className="w-10 h-10 bg-[#F59E0B]/10 text-[#F59E0B] rounded-xl flex items-center justify-center">
                              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4z" />
                                <path fillRule="evenodd" d="M3 8a1 1 0 011-1h12a1 1 0 011 1v8a1 1 0 01-1 1H4a1 1 0 01-1-1V8z" clipRule="evenodd" />
                              </svg>
                            </div>
                          )}
                          {result.type === 'article' && (
                            <div className="w-10 h-10 bg-[#2476B8]/10 text-[#2476B8] rounded-xl flex items-center justify-center">
                              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L10.586 1.586A2 2 0 009.172 0H6z" clipRule="evenodd" />
                              </svg>
                            </div>
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#1B2A4A] truncate">{result.title}</span>
                            {result.metadata?.verificationBadge && (
                              <Badge variant="success" size="xs">Verified</Badge>
                            )}
                          </div>
                          <p className="text-sm text-[#667085] mt-0.5 truncate">{result.subtitle}</p>
                          {result.description && (
                            <p className="text-sm text-[#94A3B8] mt-1 line-clamp-2">{result.description}</p>
                          )}
                          {result.metadata?.consultationFee && (
                            <div className="mt-1 flex items-center gap-3 text-xs text-[#94A3B8]">
                              <span>₦{result.metadata.consultationFee.toLocaleString()}/consultation</span>
                              {result.metadata.rating && (
                                <>
                                  <svg className="w-3.5 h-3.5 text-[#F59E0B] fill-current" viewBox="0 0 20 20" aria-hidden="true">
                                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                  </svg>
                                  <span>{result.metadata.rating} ({result.metadata.reviewCount})</span>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Arrow */}
                        <svg className="w-5 h-5 text-[#94A3B8] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="p-8 text-center">
                <svg className="w-12 h-12 mx-auto text-[#94A3B8] mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 7v.01" />
                </svg>
                <p className="text-[#667085]">No results for "{query}"</p>
                <p className="text-sm text-[#94A3B8] mt-1">Try different keywords or browse categories</p>
              </div>
            )
          ) : (
            // Recent searches
            recentSearches.length > 0 ? (
              <>
                <div className="px-4 py-2 border-b border-[#E5EAF0] flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wide">Recent Searches</p>
                  <button
                    onClick={() => {
                      localStorage.removeItem('advisora_recent_searches');
                      setRecentSearches([]);
                    }}
                    className="text-xs text-[#00A6A6] hover:text-[#008F8F]"
                  >
                    Clear all
                  </button>
                </div>
                <div className="divide-y divide-[#E5EAF0]" role="listbox">
                  {recentSearches.map((recent, index) => (
                    <button
                      key={recent}
                      onClick={() => handleRecentClick(recent)}
                      className="w-full px-4 py-4 text-left hover:bg-[#F5F7FA] transition-colors"
                      role="option"
                    >
                      <div className="flex items-center gap-3">
                        <svg className="w-5 h-5 text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-[#1B2A4A]">{recent}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="p-8 text-center">
                <svg className="w-12 h-12 mx-auto text-[#94A3B8] mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 7v.01" />
                </svg>
                <p className="text-[#667085]">Start typing to search</p>
                <p className="text-sm text-[#94A3B8] mt-1">Find lawyers, practice areas, or help articles</p>
              </div>
            )
          )}
        </div>

        {/* Shortcuts hint */}
        <div className="px-4 py-3 border-t border-[#E5EAF0] bg-[#F5F7FA]">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]">
            <kbd className="px-1.5 py-0.5 bg-white border border-[#E5EAF0] rounded">⌘K</kbd>
            <span>Open search</span>
            <kbd className="px-1.5 py-0.5 bg-white border border-[#E5EAF0] rounded">↑↓</kbd>
            <span>Navigate</span>
            <kbd className="px-1.5 py-0.5 bg-white border border-[#E5EAF0] rounded">Enter</kbd>
            <span>Select</span>
            <kbd className="px-1.5 py-0.5 bg-white border border-[#E5EAF0] rounded">Esc</kbd>
            <span>Close</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Hook to use global search
export function useGlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  // Listen for Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return { isOpen, open, close, setIsOpen };
}