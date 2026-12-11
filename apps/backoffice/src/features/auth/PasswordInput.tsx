"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "../shell/icons";

export interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  invalid?: boolean;
  describedBy?: string;
  placeholder?: string;
}

/** Password field with a show/hide toggle. */
export function PasswordInput({ id, value, onChange, autoComplete, invalid, describedBy, placeholder }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={`input h-12 w-full pr-1 ${invalid ? "input-error" : ""}`}>
      <input
        id={id}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="grow"
      />
      <button
        type="button"
        className="btn btn-ghost btn-sm btn-square text-muted"
        aria-label={visible ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
      </button>
    </div>
  );
}
