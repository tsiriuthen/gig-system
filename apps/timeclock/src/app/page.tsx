"use client";

import { HomeScreen } from "@/features/clock/HomeScreen";
import { LoadErrorScreen } from "@/features/clock/LoadErrorScreen";
import { takeBreak } from "@/features/clock/api";
import { useClock } from "@/features/clock/useClock";
import { elapsed, hhmm } from "@/features/demo/time";
import { useNow } from "@/features/demo/useNow";
import { useEmployee } from "@/features/session/session";

export default function Home() {
  const employee = useEmployee();
  const { clock, setClock, failed, reload } = useClock(!!employee);
  const now = useNow();
  if (!employee || now === undefined) return null;
  if (!clock) return failed ? <div className="mx-auto min-h-dvh max-w-md [&>*]:min-h-dvh"><LoadErrorScreen onRetry={reload} /></div> : null;

  const toggleBreak = (start: boolean) => takeBreak(start).then(setClock, reload);
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <HomeScreen
        employee={employee}
        status={clock.status}
        shift={clock.shift}
        canClockInWithoutShift={clock.canClockInWithoutShift}
        clockIn={clock.clockIn ? { at: hhmm(new Date(clock.clockIn.at)), siteName: clock.clockIn.siteName, elapsed: elapsed(now - clock.clockIn.at) } : undefined}
        currentBreak={clock.breakAt ? { startedAt: hhmm(new Date(clock.breakAt)), elapsed: elapsed(now - clock.breakAt, true) } : undefined}
        totals={clock.totals}
        onStartBreak={() => toggleBreak(true)}
        onEndBreak={() => toggleBreak(false)}
      />
    </div>
  );
}
