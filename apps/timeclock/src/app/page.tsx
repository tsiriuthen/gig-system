"use client";

import { HomeScreen } from "@/features/clock/HomeScreen";
import { SHIFT, TOTALS } from "@/features/demo/sample";
import { update, useDemo } from "@/features/demo/store";
import { elapsed, hhmm } from "@/features/demo/time";
import { useNow } from "@/features/demo/useNow";
import { useEmployee } from "@/features/session/session";

// Who is signed in comes from the API; clock status is still the demo in this browser (features/demo/store.ts).
export default function Home() {
  const employee = useEmployee();
  const s = useDemo();
  const now = useNow();
  if (!employee || !s || now === undefined) return null;

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <HomeScreen
        employee={employee}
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
