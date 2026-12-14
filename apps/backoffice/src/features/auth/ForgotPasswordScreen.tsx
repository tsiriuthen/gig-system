"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FieldLabel } from "@gig/ui";
import { AuthCard } from "./AuthCard";
import { FormAlert } from "./FormAlert";

export interface ForgotPasswordScreenProps {
  defaultEmail?: string;
  submitting?: boolean;
  /** The request went through. The message is the same whether or not the email has an account. */
  sent?: boolean;
  networkError?: boolean;
  loginHref?: string;
  onSubmit?: (email: string) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordScreen({
  defaultEmail = "", submitting = false, sent = false, networkError = false, loginHref = "/login", onSubmit,
}: ForgotPasswordScreenProps) {
  const [email, setEmail] = useState(defaultEmail);
  const valid = EMAIL_PATTERN.test(email.trim());

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (valid && !submitting) onSubmit?.(email.trim());
  };

  const back = <Link href={loginHref} className="link link-primary no-underline hover:underline">กลับไปหน้าเข้าสู่ระบบ</Link>;

  if (sent) {
    return (
      <AuthCard title="ตรวจสอบอีเมลของคุณ" footer={back}>
        <FormAlert tone="success">
          ถ้า <span className="font-semibold">{email.trim()}</span> มีบัญชีอยู่ จะได้รับลิงก์ตั้งรหัสผ่านใหม่ภายในไม่กี่นาที ลิงก์ใช้ได้ 30 นาที
        </FormAlert>
        <p className="mt-4 text-sm text-muted">ไม่ได้รับอีเมล? ดูในโฟลเดอร์จดหมายขยะ หรือติดต่อแอดมินระบบ</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="ลืมรหัสผ่าน" description="กรอกอีเมลที่ใช้เข้าสู่ระบบ แล้วเราจะส่งลิงก์ตั้งรหัสผ่านใหม่ไปให้" footer={back}>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        {networkError && <FormAlert>ส่งไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่</FormAlert>}
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor="email" className="text-sm font-semibold">อีเมล</FieldLabel>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="ตัวอย่าง wanna@company.co.th"
            className="input h-12 w-full"
            value={email}
            disabled={submitting}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary h-12" disabled={!valid || submitting}>
          {submitting && <span className="loading loading-spinner loading-sm" />}
          {submitting ? "กำลังส่ง…" : "ส่งลิงก์ตั้งรหัสผ่านใหม่"}
        </button>
      </form>
    </AuthCard>
  );
}
