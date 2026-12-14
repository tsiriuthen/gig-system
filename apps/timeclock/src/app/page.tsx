"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { HomeScreen } from "@/features/clock/HomeScreen";
import { EMPLOYEE, SHIFT, TOTALS } from "@/features/demo/sample";
import { update, useDemo } from "@/features/demo/store";
import { elapsed, hhmm } from "@/features/demo/time";
import { useNow } from "@/features/demo/useNow";

// Demo until the API is wired up: state lives in this browser (features/demo/store.ts).
export default function Home() {
  const s = useDemo();
  const router = useRouter();
  const now = useNow();
  useEffect(() => {
    if (s && !s.signedIn) router.replace("/login");
  }, [s, router]);
  if (!s?.signedIn || now === undefined) return null;

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <HomeScreen
        employee={EMPLOYEE}
        status={s.status}
        shift={SHIFT}
        clockIn={s.clockInAt ? { at: hhmm(new Date(s.clockInAt)), siteName: SHIFT.siteName, elapsed: elapsed(now - s.clockInAt) } : undefined}
        currentBreak={s.breakAt ? { startedAt: hhmm(new Date(s.breakAt)), elapsed: elapsed(now - s.breakAt, true) } : undefined}
        totals={TOTALS}
        onStartBreak={() => update({ status: "on_break", breakAt: Date.now() })}
        onEndBreak={() => update({ status: "on_duty", breakAt: undefined })}
      />
    </div>
  );
}
