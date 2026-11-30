"use client";

import { LabelHTMLAttributes, forwardRef } from 'react';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const sizeStyles = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
};

export const Label = forwardRef<HTMLLabelElement, LabelProps>(
  ({ required = false, size = 'md', className = '', children, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={`
          block font-semibold text-[#1B2A4A] mb-1.5
          ${sizeStyles[size]}
          ${className}
        `}
        {...props}
      >
        {children}
        {required && <span className="text-red-500 ml-1" aria-hidden="true">*</span>}
      </label>
    );
  }
);

Label.displayName = 'Label';