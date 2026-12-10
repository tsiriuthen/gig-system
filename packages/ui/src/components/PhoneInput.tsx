"use client";

import type { ChangeEvent } from "react";

export interface PhoneInputProps {
  id: string;
  value: string;
  /** Receives digits only, never more than `maxDigits`. */
  onChange: (digits: string) => void;
  /** Thai mobile numbers are 10 digits. */
  maxDigits?: number;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  describedBy?: string;
  placeholder?: string;
}

/** Phone number field that accepts digits only and stops at `maxDigits`. */
export function PhoneInput({
  id,
  value,
  onChange,
  maxDigits = 10,
  invalid = false,
  disabled = false,
  autoFocus = false,
  describedBy,
  placeholder = "ตัวอย่าง 0812345678",
}: PhoneInputProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value.replace(/\D/g, "").slice(0, maxDigits));
  };

  return (
    <input
      id={id}
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      pattern={`\\d{${maxDigits}}`}
      maxLength={maxDigits}
      placeholder={placeholder}
      autoFocus={autoFocus}
      disabled={disabled}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      value={value}
      onChange={handleChange}
      className={`input h-13 w-full text-[17px] tabular-nums tracking-wide placeholder:text-[15px] placeholder:tracking-normal ${invalid ? "input-error" : ""}`}
    />
  );
}
