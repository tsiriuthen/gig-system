"use client";

import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import type { NavKey, Role } from "../shell/nav";
import { RefreshIcon } from "../shell/icons";
import { TodayTable, type TodayEntry } from "./TodayTable";
import { DateNav } from "./DateNav";
import { PAST_STATUSES, STATUS, TODAY_STATUSES, statusLabel } from "./status";
import { thaiShortDate } from "./thaiDate";

/**
 * auto_closed only appears on days that are over: the system closed an entry nobody clocked out of.
 * on_leave: approved leave covers the shift, so the person is not expected (employees.md → การลา).
 */
export type PresenceStatus = "working" | "late" | "on_break" | "offsite_pending" | "clocked_out" | "auto_closed" | "on_leave" | "not_arrived";

/** Work waiting for this role. Shown only as counts on the side menu. */
export interface PendingTask {
  key: string;
  count: number;
  nav: NavKey;
}

export type DashboardState = "ready" | "loading" | "error";

export interface DashboardScreenProps {
  role: Role;
  userName: string;
  sites: Site[];
  siteId: SiteSelection;
  /** The day being viewed, "YYYY-MM-DD". */
  date: string;
  /** Today, "YYYY-MM-DD". Later dates can't be picked. */
  today: string;
  /** Current time "HH:MM", used only when viewing today. */
  now: string;
  state?: DashboardState;
  /** Menu numbers from the API; `tasks` (stories) add to them. */
  badges?: Partial<Record<NavKey, number>>;
  tasks?: PendingTask[];
  /** Everyone with a shift on that day. The summary bar counts these too. */
  entries?: TodayEntry[];
  /** Stories only: start the table already searched / filtered. */
  initialQuery?: string;
  initialTime?: string;
  initialStatus?: PresenceStatus | "all";
  initialPage?: number;
  onSiteChange?: (siteId: SiteSelection) => void;
  onDateChange?: (date: string) => void;
  /** Stories only: show the calendar already open. */
  calendarOpen?: boolean;
  onRetry?: () => void;
  onSignOut?: () => void;
}

export function DashboardScreen({
  role, userName, sites, siteId, date, today, now, state = "ready", badges: given = {}, tasks = [], entries = [], initialQuery, initialTime, initialStatus, initialPage,
  onSiteChange, onDateChange, calendarOpen, onRetry, onSignOut,
}: DashboardScreenProps) {
  // Pending work shows only as menu badges (intake C3); several tasks can share one menu.
  const badges: Partial<Record<NavKey, number>> = { ...given };
  for (const t of tasks) if (t.count > 0) badges[t.nav] = (badges[t.nav] ?? 0) + t.count;
  const loading = state === "loading";
  const past = date < today;
  const counts = Object.fromEntries([...TODAY_STATUSES, ...PAST_STATUSES].map((s) => [s, 0])) as Record<PresenceStatus, number>;
  for (const e of entries) counts[e.status] += 1;
  const scheduled = entries.length;

  return (
    <AppShell
      role={role}
      userName={userName}
      sites={sites}
      siteId={siteId}
      current="dashboard"
      title="Dashboard"
      headerAside={<DateNav date={date} today={today} onChange={onDateChange} initialOpen={calendarOpen} />}
      badges={badges}
      onSiteChange={onSiteChange}
      onSignOut={onSignOut}
    >
      {state === "error" ? (
        <div role="alert" className="flex flex-col items-center gap-4 rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
          <p className="font-semibold">โหลดข้อมูลไม่ได้</p>
          <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
          <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}>
            <RefreshIcon className="size-4" />
            ลองอีกครั้ง
          </button>
        </div>
      ) : loading ? (
        <div className="flex flex-col gap-6" aria-busy="true">
          <div className="skeleton h-28 w-full" />
          <div className="skeleton h-96 w-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {scheduled > 0 ? (
            <>
              <PresenceBar counts={counts} scheduled={scheduled} past={past} />
              <TodayTable
                key={date}
                entries={entries}
                now={past ? undefined : now}
                past={past}
                title={past ? `พนักงานวันที่ ${thaiShortDate(date)}` : "พนักงานวันนี้"}
                showSite={siteId === "all"}
                initialQuery={initialQuery}
                initialTime={initialTime}
                initialStatus={initialStatus}
                initialPage={initialPage}
              />
            </>
          ) : (
            <p className="rounded-box border border-base-300 bg-base-100 px-5 py-12 text-center text-sm text-muted">{past ? `วันที่ ${thaiShortDate(date)} ไม่มีพนักงานที่มีกะ` : "วันนี้ไม่มีพนักงานที่มีกะ"}</p>
          )}
        </div>
      )}
    </AppShell>
  );
}

function PresenceBar({ counts, scheduled, past }: { counts: Record<PresenceStatus, number>; scheduled: number; past: boolean }) {
  // People on leave are not expected, so they count in neither side of "arrived / expected".
  const expected = scheduled - counts.on_leave;
  const arrived = expected - counts.not_arrived;
  // Bar order: on site first, then gone home, then missing. A past day lists only what happened.
  const legend = past ? PAST_STATUSES.filter((s) => counts[s] > 0) : TODAY_STATUSES;
  const shown = legend.filter((s) => counts[s] > 0);
  return (
    <section aria-labelledby="presence-heading" className="rounded-box border border-base-300 bg-base-100 px-5 py-4">
      <h2 id="presence-heading" className="sr-only">สรุปการเข้างาน</h2>
      <div className="flex items-baseline gap-3">
        <span className="text-3xl font-semibold tabular-nums">{arrived} / {expected}</span>
        <span className="text-sm text-muted">
          {past ? "เข้างาน จากที่ต้องมาวันนั้น" : "เข้างานแล้ว จากที่ต้องมาวันนี้"}
          {counts.on_leave > 0 && ` · ไม่นับคนลา ${counts.on_leave} คน`}
        </span>
      </div>
      <div className="mt-3 flex h-3.5 gap-0.5" aria-hidden="true">
        {shown.map((s, i) => (
          <div
            key={s}
            title={`${statusLabel(s, past)} ${counts[s]} คน`}
            className={`${STATUS[s].dot} ${i === 0 ? "rounded-l" : ""} ${i === shown.length - 1 ? "rounded-r" : ""}`}
            style={{ flexGrow: counts[s] }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {legend.map((s) => (
          <li key={s} className={`flex items-center gap-1.5 ${counts[s] === 0 ? "text-muted" : ""}`}>
            <span aria-hidden="true" className={`size-2.5 rounded-sm ${STATUS[s].dot}`} />
            {statusLabel(s, past)} <span className="font-semibold tabular-nums">{counts[s]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
