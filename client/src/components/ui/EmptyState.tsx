"use client";

import { HTMLAttributes, forwardRef } from 'react';
import { Button } from './Button';

export interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary' | 'outline';
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  illustration?: 'default' | 'search' | 'inbox' | 'calendar' | 'wallet' | 'team' | 'verification';
  size?: 'sm' | 'md' | 'lg';
}

const illustrations = {
  default: (
    <svg className="w-16 h-16 mx-auto text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  search: (
    <svg className="w-16 h-16 mx-auto text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 7v.01" />
    </svg>
  ),
  inbox: (
    <svg className="w-16 h-16 mx-auto text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 7v.01" />
    </svg>
  ),
  calendar: (
    <svg className="w-16 h-16 mx-auto text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  ),
  wallet: (
    <svg className="w-16 h-16 mx-auto text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  team: (
    <svg className="w-16 h-16 mx-auto text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  verification: (
    <svg className="w-16 h-16 mx-auto text-[#94A3B8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
};

const sizeStyles = {
  sm: 'py-8 px-4',
  md: 'py-12 px-6',
  lg: 'py-16 px-8',
};

const titleSizeStyles = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
};

export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(
  ({
    icon,
    title,
    description,
    action,
    secondaryAction,
    illustration = 'default',
    size = 'md',
    className = '',
    children,
    ...props
  }, ref) => {
    const illustrationIcon = illustrations[illustration] || illustrations.default;

    return (
      <div
        ref={ref}
        className={`
          text-center
          ${sizeStyles[size]}
          ${className}
        `}
        {...props}
      >
        {icon ? (
          <div className="mb-4 flex justify-center">
            <div className="w-16 h-16 text-[#94A3B8] flex items-center justify-center">
              {icon}
            </div>
          </div>
        ) : (
          <div className="mb-4" aria-hidden="true">
            {illustrationIcon}
          </div>
        )}

        <h3 className={`font-bold text-[#1B2A4A] mb-2 ${titleSizeStyles[size]}`}>
          {title}
        </h3>

        {description && (
          <p className="text-[#667085] mb-6 max-w-md mx-auto text-sm md:text-base">
            {description}
          </p>
        )}

        {action && (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              onClick={action.onClick}
              variant={action.variant || 'primary'}
              size={size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md'}
            >
              {action.label}
            </Button>

            {secondaryAction && (
              <Button
                onClick={secondaryAction.onClick}
                variant="ghost"
                size={size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md'}
              >
                {secondaryAction.label}
              </Button>
            )}
          </div>
        )}

        {children}
      </div>
    );
  }
);

EmptyState.displayName = 'EmptyState';