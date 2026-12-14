"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { hhmm, hhmmss } from "@/features/demo/time";
import { useNow } from "@/features/demo/useNow";
import { keypadAction, keypadLookup, keypadPin, useDevice, type KeypadPerson } from "@/features/station/device";
import { StationCodeScreen, type StationCodeError, type StationCodeStep } from "@/features/station/StationCodeScreen";
import type { StationAction } from "@/features/station/StationScreen";

const DONE_MS = 3000;
const IDLE_MS = 30_000;

// For people without a phone: employee code, then PIN, then the button (timeclock/clock-in-out.md).
export default function StationCodePage() {
  const device = useDevice();
  const router = useRouter();
  const nowMs = useNow();
  const [step, setStep] = useState<StationCodeStep>("code");
  const [person, setPerson] = useState<KeypadPerson>();
  const [error, setError] = useState<StationCodeError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ action: StationAction; time: string; late?: boolean }>();

  // Back to the QR after the result, or after 30 seconds without a tap or key (the screen says so).
  const [activity, setActivity] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => router.push("/station"), step === "done" ? DONE_MS : IDLE_MS);
    return () => clearTimeout(t);
  }, [step, activity, router]);

  const run = async <T,>(call: Promise<{ ok: true; value: T } | { ok: false; error: StationCodeError }>, then: (value: T) => void) => {
    setSubmitting(true);
    setError(null);
    const r = await call;
    setSubmitting(false);
    if (r.ok) then(r.value);
    else setError(r.error);
  };

  if (nowMs === undefined) return null;
  return (
    <div className="h-dvh" onPointerDown={() => setActivity((n) => n + 1)} onKeyDown={() => setActivity((n) => n + 1)}>
      <StationCodeScreen
        key={step}
        siteName={"station" in device ? device.station?.site.name ?? "" : ""}
        now={hhmmss(new Date(nowMs))}
        step={step}
        employee={person && { name: person.name, code: person.code, status: person.status ?? "off_duty" }}
        defaultCode={person?.code.replace(/^EMP-/, "")}
        error={error}
        submitting={submitting}
        result={result}
        onLookup={(code) => run(keypadLookup(code), (p) => { setPerson(p); setStep("pin"); })}
        onPin={(pin) => run(keypadPin(person!.code, pin), (p) => { setPerson(p); setStep("action"); })}
        onAction={(action) => run(keypadAction(person!.ticket!, action), (r) => {
          setResult({ action: r.action, time: hhmm(new Date(r.at)), late: r.late });
          setStep("done");
        })}
      />
    </div>
  );
}
