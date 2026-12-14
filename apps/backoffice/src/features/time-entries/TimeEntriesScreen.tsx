"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { DateField } from "@gig/ui";
import { RefreshIcon, SearchIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import { PAGE_SIZES, Pagination } from "../shell/Pagination";
import { thaiShortDate } from "../dashboard/thaiDate";
import { useApiAction } from "../shell/useApiAction";
import { TYPE_LABEL, type EmployeeType } from "../employees/types";
import { applyEntryAction, entryBadge, entryMessage, type EntryAction } from "./actions";
import { EntryBadges } from "./EntryBadges";
import { EntryDrawer, type EntryPanelMode } from "./EntryDrawer";
import { awaiting, breakMinutes, counts, fullName, hoursLabel, isLocked, needsAdjust, worked, type TimeEntry } from "./types";

export type EntryTab = "adjust" | "pending" | "all";
/** Temporary and permanent employees are reported apart (R9-Q1). */
const TABS: Record<EmployeeType, EntryTab[]> = { temp: ["adjust", "all"], permanent: ["pending", "all"] };
const TAB_LABEL: Record<EntryTab, string> = { adjust: "รอปรับเวลา", pending: "รออนุมัติ", all: "ทั้งหมด" };

export interface TimeEntriesScreenProps {
  role: Role;
  userName: string;
  /** Sites this user may see. A site manager sees only these. */
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  entries: TimeEntry[];
  /** Late threshold in minutes per site (R7-Q2). */
  lateThresholds: Record<string, number>;
  /** Months ("YYYY-MM") whose pay is approved, per site (C2, R2-Q9). */
  /** Approved months per employee code (payroll.md). */
  lockedMonths: Record<string, string[]>;
  /** Other menu badges; the "รายการลงเวลา" badge is counted from `entries`. */
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  initialView?: EmployeeType;
  initialTab?: EntryTab;
  initialQuery?: string;
  initialDate?: string;
  /** Stories: open this entry's panel. */
  initialOpenId?: string;
  initialMode?: EntryPanelMode;
  showErrors?: boolean;
  /** Stories: the failure message an action showed. */
  initialError?: string;
  /** A promise means the API does it and resolves with the entry as saved; otherwise the action applies here (stories). */
  onAction?: (id: string, action: EntryAction) => void | Promise<TimeEntry>;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

function matches(e: TimeEntry, q: string) {
  if (!q) return true;
  const hay = `${e.firstName} ${e.lastName} ${e.nickname ?? ""} ${e.employeeCode}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

const stamp = (e: TimeEntry) => `${e.date} ${e.in}`;

/** Time entries as a table with a side panel (layout A). See docs/requirements/backoffice/time-entries.md */
export function TimeEntriesScreen({
  role, userName, sites, siteId, today, entries, lateThresholds, lockedMonths, badges = {}, state = "ready",
  initialView = "temp", initialTab, initialQuery = "", initialDate = "", initialOpenId, initialMode, showErrors,
  initialError, onAction, onSiteChange, onRetry, onSignOut,
}: TimeEntriesScreenProps) {
  const [list, setList] = useState(entries);
  // Entries loaded by the page after the first render replace the list.
  const [given, setGiven] = useState(entries);
  if (given !== entries) {
    setGiven(entries);
    setList(entries);
  }
  const { busy, failure, track } = useApiAction(initialError);
  const [view, setView] = useState<EmployeeType>(initialView);
  const [tab, setTab] = useState<EntryTab>(initialTab ?? TABS[initialView][0]);
  const [query, setQuery] = useState(initialQuery);
  const [date, setDate] = useState(initialDate);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [openId, setOpenId] = useState(initialOpenId);
  const [toast, setToast] = useState("");
  // Story presets (open form) apply until the first action.
  const [preset, setPreset] = useState(true);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const siteIds = sites.map((s) => s.id);
  const mine = useMemo(() => (role === "manager" ? list.filter((e) => siteIds.includes(e.siteId)) : list), [role, list, siteIds]);
  const visible = siteId === "all" ? mine : mine.filter((e) => e.siteId === siteId);
  const locked = (e: TimeEntry) => isLocked(e, lockedMonths);
  const inView = (v: EmployeeType) => visible.filter((e) => e.employeeType === v);
  const todo = (e: TimeEntry) => !locked(e) && (needsAdjust(e) || awaiting(e));
  const inTab = (t: EntryTab) =>
    inView(view).filter((e) => t === "all" || (t === "adjust" ? needsAdjust(e) && !locked(e) : awaiting(e)));
  // To do: oldest first. All: newest first.
  const rows = inTab(tab)
    .filter((e) => (!date || e.date === date) && matches(e, query.trim()))
    .sort((a, b) => (tab === "all" ? stamp(b).localeCompare(stamp(a)) : stamp(a).localeCompare(stamp(b))));
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const shown = rows.slice(from, from + pageSize);
  const filtered = query.trim() !== "" || date !== "";
  const reset = () => { setQuery(""); setDate(""); setPage(1); };
  const switchView = (v: EmployeeType) => { setView(v); setTab(TABS[v][0]); setPage(1); setOpenId(undefined); };
  const badge = entryBadge(role, userName, siteIds, mine.filter((e) => !locked(e)));

  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const threshold = (id: string) => lateThresholds[id] ?? 15;
  const open = visible.find((e) => e.id === openId);
  const close = useCallback(() => setOpenId(undefined), []);

  const run = async (id: string, action: EntryAction) => {
    const e = list.find((x) => x.id === id);
    if (!e) return;
    const pending = onAction?.(id, action);
    if (pending) {
      const next = await track(pending);
      if (!next) return;
      setList((l) => l.map((x) => (x.id === id ? next : x)));
    } else {
      setList((l) => l.map((x) => (x.id === id ? applyEntryAction(x, action, userName, today) : x)));
    }
    setToast(entryMessage(action, e));
    setPreset(false);
  };

  const emptyText =
    tab === "adjust" ? ["ปรับเวลาครบแล้ว", "รายการของพนักงานชั่วคราวที่ยังไม่ได้ปรับเวลา จะขึ้นที่นี่ก่อนอนุมัติค่าแรง"]
      : tab === "pending" ? ["ไม่มีรายการรออนุมัติ", "พนักงานประจำที่ลงเวลาในวันที่ไม่มีกะ จะขึ้นที่นี่"]
        : [`ยังไม่มีรายการลงเวลาของพนักงาน${TYPE_LABEL[view]}`, ""];

  return (
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="time-entries"
        title="รายการลงเวลา"
        badges={{ ...badges, "time-entries": badge }}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className="flex flex-col items-center gap-4 rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
            <p className="font-semibold">โหลดรายการลงเวลาไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}>
              <RefreshIcon className="size-4" />
              ลองอีกครั้ง
            </button>
          </div>
        ) : state === "loading" ? (
          <div className="flex flex-col gap-4" aria-busy="true">
            <div className="skeleton h-10 w-[32rem]" />
            <div className="skeleton h-[30rem] w-full" />
          </div>
        ) : (
          <section aria-label="รายการลงเวลา" className="rounded-box border border-base-300 bg-base-100">
            <div className="flex flex-wrap items-center gap-3 px-5 pt-4 pb-1">
              <div role="radiogroup" aria-label="ประเภทพนักงาน" className="join mr-auto">
                {(["temp", "permanent"] as const).map((v) => {
                  const n = inView(v).filter(todo).length;
                  return (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={view === v}
                      className={`btn btn-sm join-item gap-2 ${view === v ? "btn-primary" : ""}`}
                      onClick={() => switchView(v)}
                    >
                      พนักงาน{TYPE_LABEL[v]}
                      {n > 0 && <span className={`badge badge-sm tabular-nums ${view === v ? "border-0 bg-white/20 text-white" : "badge-ghost"}`}>{n}</span>}
                    </button>
                  );
                })}
              </div>
              {filtered && <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={reset}>ล้างตัวกรอง</button>}
              <label className="input input-sm w-72">
                <SearchIcon className="size-4 text-muted" />
                <input
                  type="search"
                  aria-label="ค้นหาชื่อหรือรหัสพนักงาน"
                  placeholder="ค้นหาชื่อ รหัสพนักงาน"
                  value={query}
                  onChange={(ev) => { setQuery(ev.target.value); setPage(1); }}
                />
              </label>
              <div className="w-60">
                <DateField
                  label="วันที่"
                  size="sm"
                  value={date}
                  max={today}
                  today={today}
                  placeholder="ทุกวัน"
                  clearLabel="ทุกวัน"
                  align="right"
                  onChange={(d) => { setDate(d); setPage(1); }}
                />
              </div>
            </div>

            <div role="tablist" aria-label="กลุ่มรายการ" className="flex gap-1 border-b border-base-300 px-3 pt-2">
              {TABS[view].map((t) => {
                const n = inTab(t).length;
                const on = t === tab;
                const alert = t !== "all" && n > 0;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${on ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-base-content"}`}
                    onClick={() => { setTab(t); setPage(1); }}
                  >
                    {TAB_LABEL[t]}
                    <span className={`badge badge-sm tabular-nums ${on ? "badge-primary" : alert ? "border-0 bg-amber-100 text-amber-900" : "badge-ghost"}`}>{n}</span>
                  </button>
                );
              })}
            </div>

            {rows.length === 0 ? (
              <div className="px-5 py-14 text-center text-sm text-muted">
                {filtered ? (
                  <>
                    <p>ไม่พบรายการที่ตรงกับตัวกรอง</p>
                    <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={reset}>ล้างตัวกรอง</button>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-base-content">{emptyText[0]}</p>
                    {emptyText[1] && <p className="mt-1">{emptyText[1]}</p>}
                  </>
                )}
              </div>
            ) : (
              <table className="table min-w-[58rem] table-fixed whitespace-nowrap">
                <colgroup>
                  <col />
                  <col className="w-38" />
                  <col className="w-32" />
                  <col className="w-20" />
                  <col className="w-20" />
                  <col className="w-26" />
                  <col className="w-48" />
                </colgroup>
                <thead>
                  <tr className="border-base-300 text-muted">
                    <th>พนักงาน</th>
                    <th aria-sort={tab === "all" ? "descending" : "ascending"}>วันที่ · สาขา</th>
                    <th>กะ</th>
                    <th>เข้า</th>
                    <th>ออก</th>
                    <th>ชั่วโมง</th>
                    <th>สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((e) => {
                    const mins = worked(e.in, e.out, e.breaks);
                    return (
                      <tr
                        key={e.id}
                        className={`cursor-pointer border-base-300 hover:bg-base-200 ${e.id === openId ? "bg-primary/5" : ""}`}
                        onClick={() => setOpenId(e.id)}
                      >
                        <td>
                          <button type="button" className="text-left font-medium hover:underline" onClick={(ev) => { ev.stopPropagation(); setOpenId(e.id); }}>
                            {fullName(e)}
                            {e.nickname && <span className="font-normal text-muted"> ({e.nickname})</span>}
                          </button>
                          <div className="text-xs text-muted tabular-nums">{e.employeeCode}</div>
                        </td>
                        <td>
                          {thaiShortDate(e.date)}{e.date === today && <span className="text-muted"> (วันนี้)</span>}
                          <div className="text-xs text-muted">{siteName(e.siteId)}</div>
                        </td>
                        <td className="tabular-nums">{e.shift ? `${e.shift.start}–${e.shift.end}` : <span className="text-muted">ไม่มีกะ</span>}</td>
                        <td className="tabular-nums">{e.in}</td>
                        <td className={`tabular-nums ${e.status === "auto_closed" ? "text-red-700" : ""}`}>{e.out ?? <span className="text-muted">–</span>}</td>
                        <td className="tabular-nums">
                          {mins === undefined ? <span className="text-muted">–</span> : (
                            <span className={counts(e) || e.employeeType === "permanent" ? "" : "text-muted"}>{hoursLabel(mins)}</span>
                          )}
                          {e.breaks.length > 0 && <div className="text-xs text-muted">พัก {hoursLabel(breakMinutes(e.breaks))}</div>}
                        </td>
                        <td>
                          <EntryBadges entry={e} threshold={threshold(e.siteId)} />
                          {locked(e) && <div className="mt-1 text-xs text-muted">ล็อกแล้ว อนุมัติค่าแรงแล้ว</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {rows.length > 0 && (
              <Pagination
                from={from}
                shown={shown.length}
                total={rows.length}
                all={filtered ? inTab(tab).length : undefined}
                unit="รายการ"
                page={current}
                pages={pages}
                pageSize={pageSize}
                onPage={setPage}
                onPageSize={(n) => { setPageSize(n); setPage(1); }}
              />
            )}
          </section>
        )}
      </AppShell>

      {open && (
        <EntryDrawer
          entry={open}
          siteName={siteName(open.siteId)}
          threshold={threshold(open.siteId)}
          locked={locked(open)}
          role={role}
          userName={userName}
          siteIds={siteIds}
          onClose={close}
          onAction={(a) => run(open.id, a)}
          initialMode={preset && open.id === initialOpenId ? initialMode : undefined}
          showErrors={preset && open.id === initialOpenId ? showErrors : undefined}
        />
      )}

      {(toast || failure) && (
        <div className="toast toast-start absolute z-50">
          {failure ? (
            <div role="alert" className="alert alert-error text-sm shadow-lg">{failure}</div>
          ) : (
            <div role="status" className="alert alert-success text-sm shadow-lg">{toast}</div>
          )}
        </div>
      )}
    </div>
  );
}
