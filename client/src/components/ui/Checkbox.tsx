"use client";

import { InputHTMLAttributes, forwardRef } from 'react';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  description?: string;
  fullWidth?: boolean;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, fullWidth = false, className = '', id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

    return (
      <div className={`${fullWidth ? 'w-full' : ''} flex items-start gap-3`}>
        <div className="flex items-center">
          <input
            ref={ref}
            type="checkbox"
            id={inputId}
            className={`
              w-5 h-5 rounded border-2 transition-colors
              focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20
              text-[#00A6A6] border-[#E5EAF0] checked:bg-[#00A6A6] checked:border-[#00A6A6]
              disabled:opacity-50 disabled:cursor-not-allowed
              ${className}
            `}
            aria-describedby={description ? `${inputId}-desc` : undefined}
            {...props}
          />
        </div>
        {(label || description) && (
          <div className="flex-1">
            {label && (
              <label htmlFor={inputId} className="block text-sm font-semibold text-[#1B2A4A] cursor-pointer">
                {label}
              </label>
            )}
            {description && (
              <p id={`${inputId}-desc`} className="mt-0.5 text-sm text-[#667085]">
                {description}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';