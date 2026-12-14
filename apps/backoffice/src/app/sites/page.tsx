"use client";

import { useShell } from "@/features/demo/session";
import { SitesScreen } from "@/features/sites/SitesScreen";
import { MANAGER_CANDIDATES, SITE_INFOS, STATION_COUNTS } from "@/features/sites/sample";
import { EMPLOYEES } from "@/features/employees/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in demo user comes from features/demo/session.ts.
export default function SitesPage() {
  const shell = useShell("sites");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <SitesScreen
        {...shell.props}
        today={TODAY}
        siteInfos={SITE_INFOS}
        employees={EMPLOYEES}
        candidates={MANAGER_CANDIDATES}
        stationCounts={STATION_COUNTS}
      />
    </div>
  );
}
