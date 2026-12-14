"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ClockStatus } from "@/features/clock/HomeScreen";
import { KEYPAD_PEOPLE, LATE_AFTER, SHIFT } from "@/features/demo/sample";
import { addToFeed, update, useDemo } from "@/features/demo/store";
import { hhmm, hhmmss, minutesAfter } from "@/features/demo/time";
import { useNow } from "@/features/demo/useNow";
import { useDevice } from "@/features/station/device";
import { StationCodeScreen, type StationCodeError, type StationCodeStep } from "@/features/station/StationCodeScreen";
import type { StationAction } from "@/features/station/StationScreen";

const DONE_MS = 3000;
const IDLE_MS = 30_000;

const NEXT: Record<StationAction, ClockStatus> = { clock_in: "on_duty", break_end: "on_duty", break_start: "on_break", clock_out: "off_duty" };

// Which station comes from the API; clocking in here is still the demo.
// Demo of clocking in with the 4-digit code and PIN at the station. Codes: 0142, 0157, 0163. PIN 000000 is wrong.
export default function StationCodePage() {
  const s = useDemo();
  const device = useDevice();
  const router = useRouter();
  const nowMs = useNow();
  const [step, setStep] = useState<StationCodeStep>("code");
  const [code, setCode] = useState("");
  const [error, setError] = useState<StationCodeError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [wrong, setWrong] = useState(0);
  const [result, setResult] = useState<{ action: StationAction; time: string; late?: boolean }>();

  // Back to the QR after the result, or after 30 seconds without a tap or key (the screen says so).
  const [activity, setActivity] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => router.push("/station"), step === "done" ? DONE_MS : IDLE_MS);
    return () => clearTimeout(t);
  }, [step, activity, router]);

  const person = KEYPAD_PEOPLE[code];
  const employee = person && s ? { ...person, status: s.keypad[code] ?? "off_duty" } : undefined;
  const wait = (fn: () => void) => {
    setSubmitting(true);
    setError(null);
    setTimeout(() => { setSubmitting(false); fn(); }, 500);
  };

  if (nowMs === undefined) return null;
  return (
    <div className="h-dvh" onPointerDown={() => setActivity((n) => n + 1)} onKeyDown={() => setActivity((n) => n + 1)}>
      <StationCodeScreen
        key={step}
        siteName={"station" in device ? device.station?.site.name ?? "" : ""}
        now={hhmmss(new Date(nowMs))}
        step={step}
        employee={employee}
        defaultCode={code}
        error={error}
        submitting={submitting}
        result={result}
        onLookup={(c) => wait(() => {
          setCode(c);
          if (KEYPAD_PEOPLE[c]) setStep("pin");
          else setError({ kind: "code_not_found" });
        })}
        onPin={(pin) => wait(() => {
          if (pin !== "000000") return setStep("action");
          const n = wrong + 1;
          setWrong(n);
          setError(n >= 3 ? { kind: "locked", minutesLeft: 15 } : { kind: "wrong_pin", attemptsLeft: 3 - n });
        })}
        onAction={(action) => wait(() => {
          const at = new Date();
          const late = action === "clock_in" && minutesAfter(SHIFT.start, at) > LATE_AFTER;
          update((st) => ({ keypad: { ...st.keypad, [code]: NEXT[action] } }));
          addToFeed({ name: person!.name, action, time: hhmm(at), method: "code", late });
          setResult({ action, time: hhmm(at), late });
          setStep("done");
        })}
      />
    </div>
  );
}
