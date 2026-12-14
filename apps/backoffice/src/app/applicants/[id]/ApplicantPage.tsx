"use client";

import { ApplicantDetailScreen } from "@/features/applicants/ApplicantDetailScreen";
import { APPLICANTS, SITE_MANAGERS } from "@/features/applicants/sample";
import { useShell } from "@/features/demo/session";
import { MASTER_POSITIONS, SITE_RATES } from "@/features/settings/sample";
import { TODAY } from "@/features/sample-data";

export function ApplicantPage({ id }: { id: string }) {
  const shell = useShell("applicants");
  if (!shell) return null;
  const { role, sites } = shell.props;
  const applicant = APPLICANTS.find((a) => a.id === id);
  // A manager sees only applications sent to one of their sites (applicants.md).
  const visible = role !== "manager" || (!!applicant?.employment && sites.some((s) => s.id === applicant.employment!.siteId) && applicant.status !== "reviewing");
  return (
    <div className="h-dvh">
      <ApplicantDetailScreen
        {...shell.props}
        today={TODAY}
        applicant={visible ? applicant : undefined}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
