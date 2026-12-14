"use client";

import type { SiteRate } from "../settings/types";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { PlusIcon, RefreshIcon, SearchIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import { PAGE_SIZES, Pagination } from "../shell/Pagination";
import { thaiShortDate } from "../dashboard/thaiDate";
import type { Position } from "../applicants/types";
import { useApiAction } from "../shell/useApiAction";
import { applyEmployeeAction, employeeBadge, employeeMessage, visibleEmployees, type EmployeeAction } from "./actions";
import { EmployeeDrawer } from "./EmployeeDrawer";
import type { EmployeeConfirm, EmployeePanelMode } from "./EmployeeActionPanel";
import { TermLeft } from "./EmployeeInfo";
import { StatusBadges } from "./StatusBadges";
import {
  EMPLOYEE_STATUS, TYPE_LABEL, currentTerm, daysLabel, statusOf, timeLabel,
  type Employee, type EmployeeStatus, type EmployeeType,
} from "./types";

export type EmployeeTab = EmployeeStatus | "request" | "all";

const TABS: Record<"manage" | "approve", EmployeeTab[]> = {
  manage: ["active", "upcoming", "request", "suspended", "ended", "terminated", "all"],
  approve: ["request", "active", "all"],
};
const tabLabel = (t: EmployeeTab) => (t === "all" ? "ทั้งหมด" : t === "request" ? "รออนุมัติ" : EMPLOYEE_STATUS[t].label);

export interface EmployeesScreenProps {
  role: Role;
  userName: string;
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  employees: Employee[];
  positions: Position[];
  rates: SiteRate[];
  managers: Record<string, string>;
  /** Other menu badges; the "พนักงาน" badge is counted from `employees`. */
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  initialTab?: EmployeeTab;
  initialQuery?: string;
  /** Stories: open this employee's drawer. */
  initialOpenCode?: string;
  initialMode?: EmployeePanelMode;
  initialConfirm?: EmployeeConfirm;
  showErrors?: boolean;
  /** An error from the last action, shown as a toast (stories). */
  initialError?: string;
  /**
   * Does the action. Returning a promise means the API does it: the screen waits and shows the
   * employee it resolves with, or the rejected promise's message. Returning nothing changes the
   * list here (stories).
   */
  onAction?: (code: string, action: EmployeeAction) => void | Promise<Employee>;
  /** Stories: called instead of following links. */
  onOpenFull?: (code: string) => void;
  onCreate?: () => void;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

function matches(e: Employee, q: string) {
  if (!q) return true;
  const hay = `${e.firstName} ${e.lastName} ${e.nickname ?? ""} ${e.phone} ${e.code}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

export function EmployeesScreen({
  role, userName, sites, siteId, today, employees, positions, rates, managers, badges = {}, state = "ready",
  initialTab, initialQuery = "", initialOpenCode, initialMode, initialConfirm, showErrors,
  initialError, onAction, onOpenFull, onCreate, onSiteChange, onRetry, onSignOut,
}: EmployeesScreenProps) {
  const manage = role === "hr" || role === "admin";
  const tabs = TABS[role === "manager" ? "approve" : "manage"];
  const [list, setList] = useState(employees);
  // New employees from the page (after loading from the API) replace the list.
  const [given, setGiven] = useState(employees);
  if (given !== employees) {
    setGiven(employees);
    setList(employees);
  }
  const { busy, failure, track } = useApiAction(initialError);
  const [tab, setTab] = useState<EmployeeTab>(initialTab ?? tabs[0]);
  const [query, setQuery] = useState(initialQuery);
  const [type, setType] = useState<EmployeeType | "all">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [openCode, setOpenCode] = useState(initialOpenCode);
  const [toast, setToast] = useState("");
  // Story presets (open form or dialog) apply until the first action.
  const [preset, setPreset] = useState(true);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const mine = useMemo(() => visibleEmployees(role, sites.map((s) => s.id), list), [role, sites, list]);
  const visible = useMemo(
    () => (siteId === "all" ? mine : mine.filter((e) => e.siteId === siteId || e.request?.siteId === siteId)),
    [mine, siteId],
  );

  const inTab = (t: EmployeeTab, from = visible) =>
    from.filter((e) => t === "all" || (t === "request" ? !!e.request : statusOf(e, today) === t));
  const rows = useMemo(
    () => inTab(tab)
      .filter((e) => (type === "all" || e.type === type) && matches(e, query.trim()))
      .sort((a, b) => a.firstName.localeCompare(b.firstName, "th")),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, tab, type, query, today],
  );
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const shown = rows.slice(from, from + pageSize);
  const filtered = query.trim() !== "" || type !== "all";
  const reset = () => { setQuery(""); setType("all"); setPage(1); };

  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const positionName = (id: string) => positions.find((p) => p.id === id)?.name ?? id;
  const open = visible.find((e) => e.code === openCode);
  const close = useCallback(() => setOpenCode(undefined), []);
  const ctx = { role, sites, positions, rates, managers, today };

  const run = async (code: string, action: EmployeeAction) => {
    const e = list.find((x) => x.code === code);
    if (!e) return;
    const message = employeeMessage(action, e, managers);
    const pending = onAction?.(code, action);
    if (pending) {
      const next = await track(pending);
      if (!next) return;
      setList((l) => l.map((x) => (x.code === code ? next : x)));
    } else {
      setList((l) => l.map((x) => (x.code === code ? applyEmployeeAction(x, action, userName, today, { sites, positions, rates }) : x)));
    }
    setToast(message);
    setPreset(false);
  };

  const create = manage && (
    <Link href="/employees/new" className="btn btn-primary btn-sm gap-1.5" onClick={onCreate ? (ev) => { ev.preventDefault(); onCreate(); } : undefined}>
      <PlusIcon className="size-4" />
      เพิ่มพนักงานประจำ
    </Link>
  );

  return (
    // Waiting for the API: nothing can be clicked twice.
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="employees"
        title="พนักงาน"
        headerAside={create || undefined}
        badges={{ ...badges, employees: employeeBadge(role, mine) }}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className="flex flex-col items-center gap-4 rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
            <p className="font-semibold">โหลดรายชื่อพนักงานไม่ได้</p>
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
          <section aria-label="รายชื่อพนักงาน" className="rounded-box border border-base-300 bg-base-100">
            <div className="flex flex-wrap items-center justify-end gap-3 px-5 pt-4 pb-1">
              {filtered && <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={reset}>ล้างตัวกรอง</button>}
              <label className="input input-sm w-80">
                <SearchIcon className="size-4 text-muted" />
                <input
                  type="search"
                  aria-label="ค้นหาชื่อ รหัสพนักงาน หรือเบอร์โทร"
                  placeholder="ค้นหาชื่อ รหัสพนักงาน เบอร์โทร"
                  value={query}
                  onChange={(ev) => { setQuery(ev.target.value); setPage(1); }}
                />
              </label>
              <label className="select select-sm w-48">
                <span className="label">ประเภท</span>
                <select aria-label="ประเภทพนักงาน" value={type} onChange={(ev) => { setType(ev.target.value as EmployeeType | "all"); setPage(1); }}>
                  <option value="all">ทั้งหมด</option>
                  <option value="temp">{TYPE_LABEL.temp}</option>
                  <option value="permanent">{TYPE_LABEL.permanent}</option>
                </select>
              </label>
            </div>

            <div role="tablist" aria-label="สถานะพนักงาน" className="flex gap-1 border-b border-base-300 px-3 pt-2">
              {tabs.map((t) => {
                const n = inTab(t).length;
                const on = t === tab;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${on ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-base-content"}`}
                    onClick={() => { setTab(t); setPage(1); }}
                  >
                    {tabLabel(t)}
                    <span className={`badge badge-sm tabular-nums ${on ? "badge-primary" : t === "request" && n > 0 ? "border-0 bg-violet-100 text-violet-900" : "badge-ghost"}`}>{n}</span>
                  </button>
                );
              })}
            </div>

            {rows.length === 0 ? (
              <div className="px-5 py-14 text-center text-sm text-muted">
                {filtered ? (
                  <>
                    <p>ไม่พบพนักงานที่ตรงกับการค้นหา</p>
                    <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={reset}>ล้างการค้นหา</button>
                  </>
                ) : (
                  <p>{tab === "all" ? "ยังไม่มีพนักงาน" : tab === "request" ? "ไม่มีคำขอที่รออนุมัติ" : `ไม่มีพนักงานที่${tabLabel(tab)}`}</p>
                )}
              </div>
            ) : (
              <table className="table min-w-[56rem] table-fixed whitespace-nowrap">
                <colgroup>
                  <col />
                  <col className="w-26" />
                  <col className="w-40" />
                  <col className="w-34" />
                  <col className="w-34" />
                  <col className="w-44" />
                </colgroup>
                <thead>
                  <tr className="border-base-300 text-muted">
                    <th aria-sort="ascending">พนักงาน</th>
                    <th>ประเภท</th>
                    <th>สาขา · ตำแหน่ง</th>
                    <th>กะงาน</th>
                    <th>ช่วงจ้าง</th>
                    <th>สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((e) => {
                    const t = currentTerm(e);
                    const status = statusOf(e, today);
                    return (
                      <tr
                        key={e.code}
                        className={`cursor-pointer border-base-300 hover:bg-base-200 ${e.code === openCode ? "bg-primary/5" : ""}`}
                        onClick={() => setOpenCode(e.code)}
                      >
                        <td>
                          <button type="button" className="text-left font-medium hover:underline" onClick={(ev) => { ev.stopPropagation(); setOpenCode(e.code); }}>
                            {e.firstName} {e.lastName}
                            {e.nickname && <span className="font-normal text-muted"> ({e.nickname})</span>}
                          </button>
                          <div className="text-xs text-muted tabular-nums">{e.code}</div>
                        </td>
                        <td>{TYPE_LABEL[e.type]}</td>
                        <td>
                          {siteName(e.siteId)}
                          <div className="text-xs text-muted">{positionName(e.positionId)}</div>
                        </td>
                        <td>
                          {daysLabel(e.shift.days)}
                          <div className="text-xs text-muted tabular-nums">{timeLabel(e.shift)}</div>
                        </td>
                        <td>
                          {e.type === "permanent" || !t ? <span className="text-muted">–</span> : status === "upcoming" ? (
                            <>เริ่ม {thaiShortDate(t.start)}<div className="text-xs text-muted">ถึง {thaiShortDate(t.end)}</div></>
                          ) : (
                            <>ถึง {thaiShortDate(t.end)}<div className="text-xs"><TermLeft employee={e} today={today} /></div></>
                          )}
                        </td>
                        <td><StatusBadges employee={e} today={today} /></td>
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
                unit="คน"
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
        <EmployeeDrawer
          employee={open}
          ctx={ctx}
          fullHref={`/employees/${open.code}`}
          onOpenFull={onOpenFull}
          onClose={close}
          onAction={(a) => run(open.code, a)}
          initialMode={preset && open.code === initialOpenCode ? initialMode : undefined}
          initialConfirm={preset && open.code === initialOpenCode ? initialConfirm : undefined}
          showErrors={preset && open.code === initialOpenCode ? showErrors : undefined}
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
