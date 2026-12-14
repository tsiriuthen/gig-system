"use client";

import { useShell } from "@/features/session/session";
import { OffsiteScreen } from "@/features/offsite/OffsiteScreen";
import { OFFSITE_REQUESTS, SITE_LOCATIONS } from "@/features/offsite/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in user comes from the API (features/session/session.ts).
export default function OffsitePage() {
  const shell = useShell("offsite");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <OffsiteScreen
        {...shell.props}
        today={TODAY}
        requests={OFFSITE_REQUESTS}
        siteLocations={SITE_LOCATIONS}
      />
    </div>
  );
}
