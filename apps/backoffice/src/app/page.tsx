"use client";

import { useState } from "react";
import { DashboardScreen } from "@/features/dashboard/DashboardScreen";
import { withLeaves } from "@/features/dashboard/leave";
import { HR_TASKS, MANAGER_TASKS, SMALL_ENTRIES, YESTERDAY_ENTRIES } from "@/features/dashboard/sample";
import { useShell } from "@/features/session/session";
import { EMPLOYEES } from "@/features/employees/sample";
import { NOW, TODAY, YESTERDAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in user comes from the API (features/session/session.ts).
// Only today and yesterday have sample time entries; other days show "no shifts".
export default function DashboardPage() {
  const shell = useShell("dashboard");
  const [date, setDate] = useState(TODAY);
  if (!shell) return null;

  const { role, sites, siteId } = shell.props;
  const raw = date === TODAY ? SMALL_ENTRIES : date === YESTERDAY ? YESTERDAY_ENTRIES : [];
  const names = new Set(sites.filter((s) => siteId === "all" || s.id === siteId).map((s) => s.name));
  const entries = withLeaves(raw, EMPLOYEES, date).filter((e) => names.has(e.siteName));
  const tasks = role === "hr" ? HR_TASKS : role === "manager" ? MANAGER_TASKS : [...HR_TASKS, MANAGER_TASKS[2]];

  return (
    <div className="h-dvh">
      <DashboardScreen {...shell.props} date={date} today={TODAY} now={NOW} tasks={tasks} entries={entries} onDateChange={setDate} />
    </div>
  );
}
