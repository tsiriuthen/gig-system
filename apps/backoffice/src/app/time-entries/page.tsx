"use client";

import { useShell } from "@/features/session/session";
import { TimeEntriesScreen } from "@/features/time-entries/TimeEntriesScreen";
import { LATE_THRESHOLDS, LOCKED_MONTHS, TIME_ENTRIES } from "@/features/time-entries/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in user comes from the API (features/session/session.ts).
export default function TimeEntriesPage() {
  const shell = useShell("time-entries");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <TimeEntriesScreen
        {...shell.props}
        today={TODAY}
        entries={TIME_ENTRIES}
        lateThresholds={LATE_THRESHOLDS}
        lockedMonths={LOCKED_MONTHS}
      />
    </div>
  );
}
