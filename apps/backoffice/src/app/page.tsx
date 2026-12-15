"use client";

import { useEffect, useState } from "react";
import { bangkokDate } from "@/features/applicants/api";
import { loadDashboard } from "@/features/dashboard/api";
import { DashboardScreen } from "@/features/dashboard/DashboardScreen";
import { useShell } from "@/features/session/session";

// Today's view loads again every minute, so arrivals show without a reload (dashboard.md, [proposed]).
const REFRESH_MS = 60_000;

export default function DashboardPage() {
  const shell = useShell("dashboard");
  const [today] = useState(() => bangkokDate(new Date()));
  const [date, setDate] = useState(today);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<{ key: string; value: Awaited<ReturnType<typeof loadDashboard>> }>();
  const [failed, setFailed] = useState<string>();
  const siteId = shell?.props.siteId;
  const key = `${date} ${siteId} ${attempt}`;

  useEffect(() => {
    if (!siteId) return;
    let stop = false;
    const load = () => loadDashboard(date, siteId).then(
      (value) => { if (!stop) setData({ key, value }); },
      () => { if (!stop) setFailed(key); },
    );
    void load();
    const timer = date === today ? setInterval(load, REFRESH_MS) : undefined;
    return () => { stop = true; clearInterval(timer); };
  }, [date, siteId, today, key]);

  if (!shell) return null;
  const v = data?.key === key ? data.value : undefined;
  return (
    <div className="h-dvh">
      <DashboardScreen
        {...shell.props}
        state={v ? "ready" : failed === key ? "error" : "loading"}
        date={date}
        today={v?.today ?? today}
        now={v?.now ?? ""}
        entries={v?.entries}
        onDateChange={setDate}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    </div>
  );
}
