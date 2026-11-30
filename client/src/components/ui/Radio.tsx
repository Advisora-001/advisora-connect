"use client";

import { InputHTMLAttributes, forwardRef, createContext, useContext, useState } from 'react';

interface RadioGroupContextValue {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  name: string;
}

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

export interface RadioGroupProps {
  value: string;
  onChange: (value: string) => void;
  name: string;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const RadioGroup = ({ value, onChange, name, children, disabled = false, className = '' }: RadioGroupProps) => {
  return (
    <RadioGroupContext.Provider value={{ value, onChange, name, disabled }}>
      <div className={className} role="radiogroup" aria-labelledby={`${name}-label`}>
        {children}
      </div>
    </RadioGroupContext.Provider>
  );
};

interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'name' | 'checked' | 'onChange'> {
  value: string;
  label?: string;
  description?: string;
  className?: string;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(
  ({ value, label, description, className = '', id, ...props }, ref) => {
    const context = useContext(RadioGroupContext);
    if (!context) {
      throw new Error('Radio must be used within a RadioGroup');
    }

    const { value: groupValue, onChange, name, disabled } = context;
    const isChecked = groupValue === value;
    const inputId = id || `${name}-${value}`;

    return (
      <div className={`flex items-start gap-3 ${className}`}>
        <div className="flex items-center">
          <input
            ref={ref}
            type="radio"
            id={inputId}
            name={name}
            checked={isChecked}
            onChange={() => !disabled && onChange(value)}
            disabled={disabled || props.disabled}
            className={`
              w-5 h-5 border-2 transition-colors
              focus:outline-none focus:ring-2 focus:ring-[#00A6A6]/20
              text-[#00A6A6] border-[#E5EAF0]
              disabled:opacity-50 disabled:cursor-not-allowed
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

Radio.displayName = 'Radio';