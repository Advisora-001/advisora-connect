"use client";

import { HTMLAttributes, forwardRef } from 'react';

export interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  labelPosition?: 'inside' | 'outside';
}

const sizeStyles = {
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-4',
};

export const Progress = forwardRef<HTMLDivElement, ProgressProps>(
  ({ value, max = 100, size = 'md', showLabel = false, labelPosition = 'inside', className = '', ...props }, ref) => {
    const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

    return (
      <div ref={ref} className={className} {...props}>
        <div
          className={`
            w-full rounded-full bg-[#E5EAF0] overflow-hidden
            ${sizeStyles[size]}
          `}
          role="progressbar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`
              h-full rounded-full bg-[#00A6A6] transition-all duration-300 ease-out
              ${labelPosition === 'inside' ? 'flex items-center justify-center' : ''}
            `}
            style={{ width: `${percentage}%` }}
          >
            {showLabel && labelPosition === 'inside' && (
              <span className="text-white text-xs font-semibold px-2">
                {Math.round(percentage)}%
              </span>
            )}
          </div>
        </div>
        {showLabel && labelPosition === 'outside' && (
          <div className="mt-1.5 text-sm text-[#667085] text-right">
            {Math.round(percentage)}%
          </div>
        )}
      </div>
    );
  }
);

Progress.displayName = 'Progress';