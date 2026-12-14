"use client";

import { useState } from "react";
import { RegisterScreen, type RegisterResult } from "@/features/register/RegisterScreen";
import { EMPLOYEE_PHONES, SITES } from "@/features/register/sample";
import { SAMPLE_ADDRESS_DATA } from "@/features/register/thai-address";

const SENT_KEY = "gig-recruit-demo-sent";
const TIMECLOCK_LOGIN = process.env.NEXT_PUBLIC_TIMECLOCK_URL
  ? `${process.env.NEXT_PUBLIC_TIMECLOCK_URL}/login`
  : "http://localhost:3000/login";

/** Phones that sent an application from this browser, with its number. */
function sent(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(SENT_KEY) ?? "{}");
  } catch {
    return {};
  }
}

// Demo until the API is wired up. Sending works once per phone in this browser; a second send shows
// "already waiting for review", and 0812345678 (the timeclock demo user) shows "already an employee".
export default function RegisterPage() {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<RegisterResult | null>(null);

  return (
    // Full width: the form switches between phone and desktop layouts on its own.
    <div className="min-h-dvh">
      <RegisterScreen
        sites={SITES}
        addressData={SAMPLE_ADDRESS_DATA}
        submitting={submitting}
        result={result}
        timeclockLoginUrl={TIMECLOCK_LOGIN}
        onSubmit={({ phone }) => {
          setSubmitting(true);
          setResult(null);
          setTimeout(() => {
            setSubmitting(false);
            const all = sent();
            if (EMPLOYEE_PHONES.includes(phone)) return setResult({ kind: "already_employee" });
            if (all[phone]) return setResult({ kind: "duplicate_pending" });
            const no = `RC-2569-${String(123 + Object.keys(all).length).padStart(5, "0")}`;
            localStorage.setItem(SENT_KEY, JSON.stringify({ ...all, [phone]: no }));
            setResult({ kind: "success", applicationNo: no });
          }, 800);
        }}
      />
    </div>
  );
}
