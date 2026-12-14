"use client";

import { useShell } from "@/features/demo/session";
import { ApplicantsScreen } from "@/features/applicants/ApplicantsScreen";
import { APPLICANTS, SITE_MANAGERS } from "@/features/applicants/sample";
import { MASTER_POSITIONS, SITE_RATES } from "@/features/settings/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in demo user comes from features/demo/session.ts.
export default function ApplicantsPage() {
  const shell = useShell("applicants");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <ApplicantsScreen
        {...shell.props}
        today={TODAY}
        applicants={APPLICANTS}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
