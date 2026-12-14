"use client";

import { useShell } from "@/features/demo/session";
import { SettingsScreen } from "@/features/settings/SettingsScreen";
import { MASTER_POSITIONS, QUOTAS, SITE_RATES, USERS, USER_CANDIDATES } from "@/features/settings/sample";
import { EMPLOYEES } from "@/features/employees/sample";
import { SITE_INFOS } from "@/features/sites/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in demo user comes from features/demo/session.ts. Admins only.
export default function SettingsPage() {
  const shell = useShell("settings");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <SettingsScreen
        {...shell.props}
        me={shell.me}
        siteInfos={SITE_INFOS}
        today={TODAY}
        users={USERS}
        candidates={USER_CANDIDATES}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        quotas={QUOTAS}
        employees={EMPLOYEES}
      />
    </div>
  );
}
