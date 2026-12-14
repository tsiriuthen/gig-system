"use client";

import { useShell } from "@/features/demo/session";
import { ReportsScreen } from "@/features/reports/ReportsScreen";
import { REPORT_ENTRIES } from "@/features/reports/sample";
import { EMPLOYEES } from "@/features/employees/sample";
import { LATE_THRESHOLDS } from "@/features/time-entries/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in demo user comes from features/demo/session.ts.
export default function ReportsPage() {
  const shell = useShell("reports");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <ReportsScreen
        {...shell.props}
        today={TODAY}
        employees={EMPLOYEES}
        entries={REPORT_ENTRIES}
        thresholds={LATE_THRESHOLDS}
        initialRange={{ from: "2026-11-01", to: "2026-11-30" }}
      />
    </div>
  );
}
