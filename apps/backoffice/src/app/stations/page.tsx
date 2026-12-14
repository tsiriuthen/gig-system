"use client";

import { useShell } from "@/features/session/session";
import { StationsScreen } from "@/features/stations/StationsScreen";
import { NOW_AT, STATIONS } from "@/features/stations/sample";
import { SITE_INFOS } from "@/features/sites/sample";

// Sample data until the API is wired up; the signed-in user comes from the API (features/session/session.ts).
export default function StationsPage() {
  const shell = useShell("stations");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <StationsScreen
        {...shell.props}
        now={NOW_AT}
        siteInfos={SITE_INFOS}
        stations={STATIONS}
        setupUrl="timeclock.example.com/station/setup"
      />
    </div>
  );
}
