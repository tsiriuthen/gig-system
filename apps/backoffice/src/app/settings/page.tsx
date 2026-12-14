"use client";

import { bangkokDate } from "@/features/applicants/api";
import { loadEmployees } from "@/features/employees/api";
import { usePageData } from "@/features/employees/usePageData";
import { useShell } from "@/features/session/session";
import { loadSettings, runSettingsAction } from "@/features/settings/api";
import { SettingsScreen } from "@/features/settings/SettingsScreen";
import { loadSites } from "@/features/sites/api";

// Sites show who manages what and which rates to set; employees count who is in each position.
const load = async () => {
  const [settings, sites, staff] = await Promise.all([loadSettings(), loadSites(), loadEmployees()]);
  return { settings, siteInfos: sites.siteInfos, employees: staff.employees };
};

/** Admins only (settings.md). */
export default function SettingsPage() {
  const shell = useShell("settings");
  const { data, state, reload } = usePageData(!!shell, load);
  if (!shell) return null;
  const v = data?.value;
  return (
    <div className="h-dvh">
      <SettingsScreen
        {...shell.props}
        me={shell.me}
        state={state}
        today={bangkokDate(new Date())}
        siteInfos={v?.siteInfos ?? NONE}
        employees={v?.employees ?? NONE}
        users={v?.settings.users ?? NONE}
        candidates={v?.settings.candidates ?? NONE}
        positions={v?.settings.positions ?? NONE}
        rates={v?.settings.rates ?? NONE}
        quotas={v?.settings.quotas ?? NO_QUOTAS}
        quotasUpdated={v?.settings.quotasUpdated}
        onRetry={reload}
        onAction={runSettingsAction}
      />
    </div>
  );
}

// Stable while loading, so the screen does not take them for new data on every render.
const NONE: never[] = [];
const NO_QUOTAS = { sick: 30, personal: 3, vacation: 6 };
