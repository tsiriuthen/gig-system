"use client";

import { useCallback } from "react";
import { bangkokDate } from "@/features/applicants/api";
import { usePageData } from "@/features/employees/usePageData";
import { refreshBadges, useShell } from "@/features/session/session";
import { loadEntries, runEntryAction } from "@/features/time-entries/api";
import { TimeEntriesScreen } from "@/features/time-entries/TimeEntriesScreen";

export default function TimeEntriesPage() {
  const shell = useShell("time-entries");
  const userName = shell?.props.userName ?? "";
  const load = useCallback(() => loadEntries(userName), [userName]);
  const { data, state, reload } = usePageData(!!shell, load);
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <TimeEntriesScreen
        {...shell.props}
        state={state}
        today={bangkokDate(new Date())}
        entries={data?.value.entries ?? []}
        lateThresholds={data?.value.lateThresholds ?? {}}
        lockedMonths={data?.value.lockedMonths ?? {}}
        onRetry={reload}
        onAction={(id, action) => runEntryAction(id, action, userName).finally(() => void refreshBadges())}
      />
    </div>
  );
}
