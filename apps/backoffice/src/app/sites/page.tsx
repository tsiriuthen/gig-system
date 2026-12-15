"use client";

import { bangkokDate } from "@/features/applicants/api";
import { loadEmployees } from "@/features/employees/api";
import { usePageData } from "@/features/employees/usePageData";
import { useShell } from "@/features/session/session";
import { loadSites, runSiteAction } from "@/features/sites/api";
import { SitesScreen } from "@/features/sites/SitesScreen";

// Staff counts and "can it close" come from the employee list (sites.md, R12-Q3).
const load = async () => {
  const [sites, staff] = await Promise.all([loadSites(), loadEmployees()]);
  return { ...sites, employees: staff.employees };
};

export default function SitesPage() {
  const shell = useShell("sites");
  const { data, state, reload } = usePageData(!!shell, load);
  if (!shell) return null;
  const v = data?.value;
  return (
    <div className="h-dvh">
      <SitesScreen
        {...shell.props}
        state={state}
        today={bangkokDate(new Date())}
        siteInfos={v?.siteInfos ?? EMPTY_SITES}
        employees={v?.employees ?? []}
        candidates={v?.candidates ?? EMPTY_PEOPLE}
        stationCounts={v?.stationCounts ?? EMPTY_COUNTS}
        onRetry={reload}
        onAction={runSiteAction}
      />
    </div>
  );
}

// Stable while loading, so the screen does not take them for new data on every render.
const EMPTY_SITES: never[] = [];
const EMPTY_PEOPLE: never[] = [];
const EMPTY_COUNTS = {};
