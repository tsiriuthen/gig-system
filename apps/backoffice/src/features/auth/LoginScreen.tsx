"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FieldLabel } from "@gig/ui";
import { AuthCard } from "./AuthCard";
import { FormAlert } from "./FormAlert";
import { PasswordInput } from "./PasswordInput";

export type LoginError =
  /** Never says which field was wrong (docs/requirements/backoffice/auth.md). */
  | { kind: "invalid_credentials"; attemptsLeft?: number }
  | { kind: "locked"; minutesLeft: number }
  | { kind: "disabled" }
  | { kind: "network" };

export interface LoginScreenProps {
  defaultEmail?: string;
  defaultPassword?: string;
  submitting?: boolean;
  error?: LoginError | null;
  /** Shown when the user was sent here because their session ended. */
  sessionExpired?: boolean;
  forgotHref?: string;
  onSubmit?: (values: { email: string; password: string }) => void;
}

function errorMessage(error: LoginError) {
  switch (error.kind) {
    case "invalid_credentials":
      return error.attemptsLeft !== undefined && error.attemptsLeft <= 3
        ? `อีเมลหรือรหัสผ่านไม่ถูกต้อง เหลืออีก ${error.attemptsLeft} ครั้งก่อนบัญชีถูกล็อก 15 นาที`
        : "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
    case "locked":
      return `บัญชีถูกล็อกชั่วคราวเพราะกรอกรหัสผ่านผิดหลายครั้ง ลองใหม่ได้ในอีก ${error.minutesLeft} นาที`;
    case "disabled":
      return "บัญชีนี้ถูกปิดการใช้งาน ติดต่อแอดมินระบบ";
    case "network":
      return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  }
}

export function LoginScreen({
  defaultEmail = "", defaultPassword = "", submitting = false, error = null, sessionExpired = false, forgotHref = "/forgot-password", onSubmit,
}: LoginScreenProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState(defaultPassword);

  const blocked = error?.kind === "locked" || error?.kind === "disabled";
  const canSubmit = email.trim() !== "" && password !== "" && !submitting && !blocked;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) onSubmit?.({ email: email.trim(), password });
  };

  return (
    <AuthCard title="เข้าสู่ระบบ" description="สำหรับ HR ผู้บริหารสาขา และแอดมิน" footer="พนักงานที่ลงเวลา ใช้เว็บ Timeclock แทน">
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        {error ? (
          <FormAlert id="login-error" tone={blocked ? "warning" : "error"}>{errorMessage(error)}</FormAlert>
        ) : (
          sessionExpired && <FormAlert tone="info">หมดเวลาการใช้งาน เข้าสู่ระบบอีกครั้ง</FormAlert>
        )}

        <fieldset disabled={submitting || blocked} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="email" className="text-sm font-semibold">อีเมล</FieldLabel>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              placeholder="ตัวอย่าง wanna@company.co.th"
              className={`input h-12 w-full ${error?.kind === "invalid_credentials" ? "input-error" : ""}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={error?.kind === "invalid_credentials" || undefined}
              aria-describedby={error ? "login-error" : undefined}
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <FieldLabel htmlFor="password" className="text-sm font-semibold">รหัสผ่าน</FieldLabel>
              <Link href={forgotHref} className="link link-primary text-sm no-underline hover:underline">ลืมรหัสผ่าน?</Link>
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
              invalid={error?.kind === "invalid_credentials"}
              describedBy={error ? "login-error" : undefined}
            />
          </div>
        </fieldset>

        <button type="submit" className="btn btn-primary h-12" disabled={!canSubmit}>
          {submitting && <span className="loading loading-spinner loading-sm" />}
          {submitting ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
        </button>
      </form>
    </AuthCard>
  );
}
