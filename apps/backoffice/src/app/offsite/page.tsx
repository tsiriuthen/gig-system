"use client";

import { useCallback } from "react";
import { bangkokDate } from "@/features/applicants/api";
import { usePageData } from "@/features/employees/usePageData";
import { decideOffsite, loadOffsite } from "@/features/offsite/api";
import { OffsiteScreen } from "@/features/offsite/OffsiteScreen";
import { refreshBadges, useShell } from "@/features/session/session";

export default function OffsitePage() {
  const shell = useShell("offsite");
  const userName = shell?.props.userName ?? "";
  const load = useCallback(() => loadOffsite(userName), [userName]);
  const { data, state, reload } = usePageData(!!shell, load);
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <OffsiteScreen
        {...shell.props}
        state={state}
        today={bangkokDate(new Date())}
        requests={data?.value.requests ?? []}
        siteLocations={data?.value.siteLocations ?? {}}
        onRetry={reload}
        onDecide={(id, action) => decideOffsite(id, action, userName).finally(() => void refreshBadges())}
      />
    </div>
  );
}
