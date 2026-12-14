"use client";

import { useEffect, useState } from "react";
import { RegisterScreen, type RegisterResult } from "@/features/register/RegisterScreen";
import { RegisterLoadState } from "@/features/register/RegisterLoadState";
import { loadRegisterData, submitApplication, type RegisterData } from "@/features/register/api";

const TIMECLOCK_LOGIN = process.env.NEXT_PUBLIC_TIMECLOCK_URL
  ? `${process.env.NEXT_PUBLIC_TIMECLOCK_URL}/login`
  : "http://localhost:3000/login";

type Load = { state: "loading" } | { state: "failed" } | { state: "ready"; data: RegisterData };

export default function RegisterPage() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<RegisterResult | null>(null);

  // Sites and the address list come from the API; `attempt` changes when the applicant presses retry.
  useEffect(() => {
    let cancelled = false;
    loadRegisterData().then(
      (data) => !cancelled && setLoad({ state: "ready", data }),
      () => !cancelled && setLoad({ state: "failed" }),
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (load.state !== "ready") {
    return (
      <div className="h-dvh">
        <RegisterLoadState
          failed={load.state === "failed"}
          onRetry={() => {
            setLoad({ state: "loading" });
            setAttempt((n) => n + 1);
          }}
        />
      </div>
    );
  }

  return (
    // Full width: the form switches between phone and desktop layouts on its own.
    <div className="min-h-dvh">
      <RegisterScreen
        sites={load.data.sites}
        addressData={load.data.addressData}
        submitting={submitting}
        result={result}
        timeclockLoginUrl={TIMECLOCK_LOGIN}
        onSubmit={async (values) => {
          setSubmitting(true);
          setResult(null);
          setResult(await submitApplication(values));
          setSubmitting(false);
        }}
      />
    </div>
  );
}
