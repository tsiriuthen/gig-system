"use client";

import type { ChangeEvent } from "react";

export interface PinInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Number of digits. Default 6. */
  length?: number;
  /** "current-password" when logging in, "new-password" when setting a PIN. */
  autoComplete?: "current-password" | "new-password" | "off";
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** id of the element that describes an error or hint for this field. */
  describedBy?: string;
  size?: "md" | "lg";
}

/**
 * Masked numeric PIN field. Keeps only digits and caps the length, and shows
 * one dot per digit entered underneath so people can count without seeing it.
 */
export function PinInput({
  id,
  value,
  onChange,
  length = 6,
  autoComplete = "current-password",
  invalid = false,
  disabled = false,
  autoFocus = false,
  describedBy,
  size = "md",
}: PinInputProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value.replace(/\D/g, "").slice(0, length));
  };

  const big = size === "lg";

  return (
    <div className="flex flex-col gap-2">
      <input
        id={id}
        type="password"
        inputMode="numeric"
        pattern={`\\d{${length}}`}
        maxLength={length}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={value}
        onChange={handleChange}
        className={`input w-full font-semibold tracking-[0.6em] ${big ? "h-18 text-3xl" : "h-13 text-2xl"} ${
          invalid ? "input-error" : ""
        }`}
      />
      <div aria-hidden="true" className="flex justify-center gap-2">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={`size-2.5 rounded-full ${i < value.length ? (invalid ? "bg-red-600" : "bg-primary") : "bg-base-300"}`}
          />
        ))}
      </div>
    </div>
  );
}
