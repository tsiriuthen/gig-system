import { get } from "../api/client";
import type { SiteSelection } from "../shell/AppShell";
import type { LeaveType } from "../employees/types";
import type { PresenceStatus } from "./DashboardScreen";
import type { TodayEntry } from "./TodayTable";

interface ApiRow {
  id: string; code: string; first_name: string; last_name: string; site_id: string; site_name: string;
  shift: string; clock_in: string | null; clock_out: string | null; status: PresenceStatus; leave: LeaveType | null;
}

/** Everyone expected at work on the day, at the chosen site (dashboard.md). */
export async function loadDashboard(date: string, siteId: SiteSelection) {
  const r = await get<{ today: string; now: string; entries: ApiRow[] }>("/api/backoffice/dashboard/", { date, site: siteId });
  const entries: TodayEntry[] = r.entries.map((e) => ({
    id: e.id, code: e.code, firstName: e.first_name, lastName: e.last_name, siteName: e.site_name, shift: e.shift,
    clockIn: e.clock_in ?? undefined, clockOut: e.clock_out ?? undefined, status: e.status, leave: e.leave ?? undefined,
  }));
  return { today: r.today, now: r.now, entries };
}
