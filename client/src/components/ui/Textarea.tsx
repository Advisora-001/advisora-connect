"use client";

import { TextareaHTMLAttributes, forwardRef } from 'react';

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onError' | 'error'> {
  label?: string;
  error?: string;
  helperText?: string;
  fullWidth?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, fullWidth = true, className = '', id, ...restProps }: TextareaProps, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

    // Explicitly filter out custom props from restProps
    const customProps = ['error', 'helperText', 'fullWidth', 'label', 'className', 'id'] as const;
    const rest: Record<string, unknown> = {};
    const restPropsRecord = restProps as Record<string, unknown>;
    for (const key in restProps) {
      if (!['error', 'helperText', 'fullWidth', 'label', 'className', 'id'].includes(key)) {
        (rest as Record<string, unknown>)[key] = restPropsRecord[key];
      }
    }

    const nativeProps: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'ref'> = {
      id: inputId,
      className: `
        w-full px-4 py-3 rounded-lg border transition-colors resize-y min-h-[100px]
        focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20 focus:border-[#00A6A6]
        disabled:bg-[#F5F7FA] disabled:cursor-not-allowed
        ${error ? 'border-red-500 focus:ring-red-200 focus:border-red-500' : 'border-[#E5EAF0]'}
        ${className}
      `,
      'aria-invalid': error ? 'true' : 'false',
      'aria-describedby': error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined,
      ...restProps,
    };

    return (
      <div className={`${fullWidth ? 'w-full' : ''}`}>
        {label && (
          <label htmlFor={inputId} className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">
            {label}
          </label>
        )}
        <textarea ref={ref} {...restProps} />
        {error && (
          <p id={`${inputId}-error`} className="mt-1.5 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p id={`${inputId}-helper`} className="mt-1.5 text-sm text-[#94A3B8]">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';