"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FieldLabel } from "@gig/ui";
import { AuthCard } from "./AuthCard";
import { FormAlert } from "./FormAlert";
import { PasswordInput } from "./PasswordInput";

/** Proposed rules, see docs/requirements/backoffice/auth.md. */
export const PASSWORD_RULES = [
  { id: "length", label: "อย่างน้อย 10 ตัวอักษร", test: (p: string) => p.length >= 10 },
  { id: "letter", label: "มีตัวอักษร", test: (p: string) => /[A-Za-z\u0E00-\u0E7F]/.test(p) },
  { id: "digit", label: "มีตัวเลข", test: (p: string) => /\d/.test(p) },
] as const;

export type ResetPasswordState = "form" | "link_expired" | "done";

export interface ResetPasswordScreenProps {
  state?: ResetPasswordState;
  defaultPassword?: string;
  defaultConfirm?: string;
  submitting?: boolean;
  networkError?: boolean;
  /** The API turned the password down, e.g. a rule the page does not check. */
  error?: string;
  loginHref?: string;
  forgotHref?: string;
  onSubmit?: (password: string) => void;
}

export function ResetPasswordScreen({
  state = "form", defaultPassword = "", defaultConfirm = "", submitting = false, networkError = false, error,
  loginHref = "/login", forgotHref = "/forgot-password", onSubmit,
}: ResetPasswordScreenProps) {
  const [password, setPassword] = useState(defaultPassword);
  const [confirm, setConfirm] = useState(defaultConfirm);

  if (state === "link_expired") {
    return (
      <AuthCard title="ลิงก์ใช้ไม่ได้แล้ว">
        <FormAlert tone="warning">ลิงก์นี้หมดอายุหรือถูกใช้ไปแล้ว ขอลิงก์ใหม่เพื่อตั้งรหัสผ่าน</FormAlert>
        <Link href={forgotHref} className="btn btn-primary mt-5 h-12 w-full">ขอลิงก์ใหม่</Link>
      </AuthCard>
    );
  }

  if (state === "done") {
    return (
      <AuthCard title="ตั้งรหัสผ่านใหม่แล้ว">
        <FormAlert tone="success">ใช้รหัสผ่านใหม่เข้าสู่ระบบได้เลย</FormAlert>
        <Link href={loginHref} className="btn btn-primary mt-5 h-12 w-full">ไปหน้าเข้าสู่ระบบ</Link>
      </AuthCard>
    );
  }

  const rulesMet = PASSWORD_RULES.every((r) => r.test(password));
  const mismatch = confirm !== "" && confirm !== password;
  const canSubmit = rulesMet && confirm === password && !submitting;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) onSubmit?.(password);
  };

  return (
    <AuthCard title="ตั้งรหัสผ่านใหม่" footer={<Link href={loginHref} className="link link-primary no-underline hover:underline">กลับไปหน้าเข้าสู่ระบบ</Link>}>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        {networkError && <FormAlert>บันทึกไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่</FormAlert>}
        {error && <FormAlert>{error}</FormAlert>}
        <fieldset disabled={submitting} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="new-password" className="text-sm font-semibold">รหัสผ่านใหม่</FieldLabel>
            <PasswordInput id="new-password" autoComplete="new-password" value={password} onChange={setPassword} describedBy="password-rules" />
            <ul id="password-rules" className="mt-1 flex flex-col gap-1 text-sm">
              {PASSWORD_RULES.map((rule) => {
                const ok = rule.test(password);
                return (
                  <li key={rule.id} className={`flex items-center gap-2 ${ok ? "text-green-700" : "text-muted"}`}>
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-4">
                      {ok ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <circle cx="12" cy="12" r="7" />}
                    </svg>
                    {rule.label}
                    <span className="sr-only">{ok ? " (ผ่าน)" : " (ยังไม่ผ่าน)"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="confirm-password" className="text-sm font-semibold">ยืนยันรหัสผ่านใหม่</FieldLabel>
            <PasswordInput id="confirm-password" autoComplete="new-password" value={confirm} onChange={setConfirm} invalid={mismatch} describedBy={mismatch ? "confirm-error" : undefined} />
            {mismatch && <p id="confirm-error" className="text-sm text-red-700">รหัสผ่านทั้งสองช่องไม่ตรงกัน</p>}
          </div>
        </fieldset>
        <button type="submit" className="btn btn-primary h-12" disabled={!canSubmit}>
          {submitting && <span className="loading loading-spinner loading-sm" />}
          {submitting ? "กำลังบันทึก…" : "ตั้งรหัสผ่านใหม่"}
        </button>
      </form>
    </AuthCard>
  );
}
