"use client";

import { useEffect, useState } from "react";
import { loadHistory, type ClockHistory } from "@/features/clock/api";
import { HistoryScreen } from "@/features/clock/HistoryScreen";
import { LoadErrorScreen } from "@/features/clock/LoadErrorScreen";
import { useEmployee } from "@/features/session/session";

export default function HistoryPage() {
  const employee = useEmployee();
  const [month, setMonth] = useState<string>();
  const [data, setData] = useState<ClockHistory>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Which month's data is on screen; another month is loading while it differs from `month`.
  const loading = !!data && !!month && data.month !== month;

  useEffect(() => {
    if (!employee) return;
    let stop = false;
    loadHistory(month).then(
      (h) => { if (!stop) { setData(h); setFailed(false); } },
      () => { if (!stop) setFailed(true); },
    );
    return () => { stop = true; };
  }, [employee, month, attempt]);

  if (!employee) return null;
  if (!data) {
    return failed
      ? <div className="mx-auto min-h-dvh max-w-md [&>*]:min-h-dvh"><LoadErrorScreen onRetry={() => setAttempt((n) => n + 1)} /></div>
      : null;
  }
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <HistoryScreen
        months={data.months}
        month={month ?? data.month}
        totals={data.totals}
        days={data.days}
        loading={loading}
        onMonthChange={setMonth}
      />
    </div>
  );
}
