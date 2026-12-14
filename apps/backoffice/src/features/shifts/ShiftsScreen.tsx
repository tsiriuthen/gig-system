"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { ChevronLeftIcon, ChevronRightIcon, RefreshIcon, SearchIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import { DAY_LABELS } from "../applicants/types";
import { addDays, thaiDate, thaiShortDate } from "../dashboard/thaiDate";
import { applyEmployeeAction, employeeMessage, type EmployeeAction } from "../employees/actions";
import type { NewLeave } from "../employees/LeaveSection";
import { useApiAction } from "../shell/useApiAction";
import { LeaveDialog } from "./LeaveDialog";
import {
  LEAVE_LABEL, TYPE_LABEL, fullName, leaveOn, timeLabel, weekday, worksOn,
  type Employee, type Leave, type LeaveType,
} from "../employees/types";

/** "leave" = any leave this week; or one type (shifts.md). */
export type ShiftFilter = "all" | "leave" | LeaveType;
const LEAVE_TYPES: LeaveType[] = ["sick", "personal", "vacation"];

export interface ShiftsScreenProps {
  role: Role;
  userName: string;
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  employees: Employee[];
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  /** Any day of the week to show first; defaults to this week. */
  initialWeek?: string;
  initialQuery?: string;
  initialFilter?: ShiftFilter;
  /** Base for the links to the employee page. */
  employeeHref?: (code: string) => string;
  /** Stories: open the leave dialog for this employee and day. */
  initialOpen?: { code: string; date: string };
  initialLeaveDraft?: Partial<NewLeave>;
  initialConfirmCancel?: boolean;
  showErrors?: boolean;
  /** Leave recorded or cancelled from this page (R11-Q1). */
  /** Stories: the failure message an action showed. */
  initialError?: string;
  /** A promise means the API does it and resolves with the employee as saved; otherwise it applies here (stories). */
  onAction?: (code: string, action: EmployeeAction) => void | Promise<Employee>;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

type Cell = { kind: "shift" } | { kind: "leave"; leave: Leave } | { kind: "none" };

/** Monday of the week holding this date. */
export const weekStart = (iso: string) => addDays(iso, -weekday(iso));

function cellOf(e: Employee, date: string): Cell {
  if (!worksOn(e, date)) return { kind: "none" };
  const leave = leaveOn(e, date);
  return leave ? { kind: "leave", leave } : { kind: "shift" };
}

/**
 * One week of every employee's shift at the chosen sites, with leave (layout A, R10-Q1).
 * Shifts are set on the employee page (R10-Q2); leave can be recorded here by clicking a shift (R11-Q1).
 */
export function ShiftsScreen({
  role, userName, sites, siteId, today, employees, badges = {}, state = "ready", initialWeek, initialQuery = "", initialFilter = "all",
  employeeHref = (code) => `/employees/${code}`, initialOpen, initialLeaveDraft, initialConfirmCancel, showErrors,
  initialError, onAction, onSiteChange, onRetry, onSignOut,
}: ShiftsScreenProps) {
  const [list, setList] = useState(employees);
  // Employees loaded by the page after the first render replace the list.
  const [given, setGiven] = useState(employees);
  if (given !== employees) {
    setGiven(employees);
    setList(employees);
  }
  const { busy, failure, track } = useApiAction(initialError);
  const [open, setOpen] = useState(initialOpen);
  const [preset, setPreset] = useState(true);
  const [toast, setToast] = useState("");
  const close = useCallback(() => { setOpen(undefined); setPreset(false); }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const run = async (code: string, action: EmployeeAction) => {
    const e = list.find((x) => x.code === code);
    if (!e) return;
    const pending = onAction?.(code, action);
    if (pending) {
      // The dialog stays open when the API refuses it.
      const next = await track(pending);
      if (!next) return;
      setList((l) => l.map((x) => (x.code === code ? next : x)));
    } else {
      setList((l) => l.map((x) => (x.code === code ? applyEmployeeAction(x, action, userName, today, { sites, positions: [], rates: [] }) : x)));
    }
    setToast(employeeMessage(action, e, {}));
    close();
  };
  const openEmployee = open && list.find((x) => x.code === open.code);
  const [start, setStart] = useState(weekStart(initialWeek ?? today));
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<ShiftFilter>(initialFilter);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const thisWeek = start === weekStart(today);

  const atSites = list.filter((e) => (siteId === "all" ? sites.some((s) => s.id === e.siteId) : e.siteId === siteId));
  const inWeek = atSites
    .map((e) => ({ e, cells: days.map((d) => cellOf(e, d)) }))
    .filter((r) => r.cells.some((c) => c.kind !== "none"));
  const q = query.trim().toLowerCase();
  const onLeave = (cells: Cell[], f: ShiftFilter) =>
    f === "all" || cells.some((c) => c.kind === "leave" && (f === "leave" || c.leave.type === f));
  const leaveCount = (f: ShiftFilter) => inWeek.filter((r) => onLeave(r.cells, f)).length;
  const rows = inWeek
    .filter(({ cells }) => onLeave(cells, filter))
    .filter(({ e }) => !q || [fullName(e), e.nickname ?? "", e.code].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => a.e.shift.start.localeCompare(b.e.shift.start) || fullName(a.e).localeCompare(fullName(b.e), "th"));
  // Counted over everyone in the week, not only the search results.
  const staffed = days.map((_, i) => inWeek.filter((r) => r.cells[i].kind === "shift").length);

  const end = days[6];
  const weekLabel = `${thaiShortDate(start)} – ${thaiShortDate(end)} ${Number(end.slice(0, 4)) + 543}`;

  return (
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="shifts"
        title="กะงาน"
        badges={badges}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className="flex flex-col items-center gap-4 rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
            <p className="font-semibold">โหลดกะงานไม่ได้</p>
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
          <section aria-label="กะงานรายสัปดาห์" className="rounded-box border border-base-300 bg-base-100">
            <div className="flex flex-wrap items-center gap-3 px-5 py-4">
              <div className="flex items-center gap-1">
                <button type="button" aria-label="สัปดาห์ก่อน" className="btn btn-ghost btn-sm btn-square" onClick={() => setStart(addDays(start, -7))}>
                  <ChevronLeftIcon className="size-4" />
                </button>
                <h2 className="min-w-48 text-center font-semibold tabular-nums" aria-live="polite">{weekLabel}</h2>
                <button type="button" aria-label="สัปดาห์ถัดไป" className="btn btn-ghost btn-sm btn-square" onClick={() => setStart(addDays(start, 7))}>
                  <ChevronRightIcon className="size-4" />
                </button>
              </div>
              <button type="button" className="btn btn-outline btn-sm border-base-300" disabled={thisWeek} onClick={() => setStart(weekStart(today))}>สัปดาห์นี้</button>
              <div className="mr-auto flex items-center gap-3 pl-2 text-xs text-muted">
                <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-blue-100" />กะงาน</span>
                <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-amber-100" />ลา</span>
              </div>
              <label className="select select-sm w-52">
                <span className="label">สถานะ</span>
                <select aria-label="กรองสถานะ" value={filter} onChange={(ev) => setFilter(ev.target.value as ShiftFilter)}>
                  <option value="all">ทุกคน ({inWeek.length})</option>
                  <option value="leave">ลา ({leaveCount("leave")})</option>
                  {LEAVE_TYPES.map((t) => <option key={t} value={t}>{LEAVE_LABEL[t]} ({leaveCount(t)})</option>)}
                </select>
              </label>
              <label className="input input-sm w-72">
                <SearchIcon className="size-4 text-muted" />
                <input
                  type="search"
                  aria-label="ค้นหาชื่อหรือรหัสพนักงาน"
                  placeholder="ค้นหาชื่อ รหัสพนักงาน"
                  value={query}
                  onChange={(ev) => setQuery(ev.target.value)}
                />
              </label>
            </div>

            {inWeek.length === 0 || rows.length === 0 ? (
              <div className="border-t border-base-300 px-6 py-16 text-center">
                <p className="font-semibold">
                  {inWeek.length === 0 ? "ไม่มีพนักงานที่มีกะในสัปดาห์นี้"
                    : q ? `ไม่พบพนักงานที่ตรงกับ "${query}"`
                      : `ไม่มีใคร${filter === "leave" ? "ลา" : LEAVE_LABEL[filter as LeaveType]}ในสัปดาห์นี้`}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {inWeek.length === 0 ? "ตั้งกะของแต่ละคนได้ที่หน้าพนักงาน" : q ? "ลองค้นด้วยชื่อเล่นหรือรหัสพนักงาน" : "ลองเลื่อนไปสัปดาห์อื่น"}
                </p>
                {inWeek.length > 0 && (
                  <button type="button" className="btn btn-ghost btn-sm mt-3 text-primary" onClick={() => { setQuery(""); setFilter("all"); }}>ล้างตัวกรอง</button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto border-t border-base-300">
                <table className="table table-sm table-fixed">
                  <colgroup>
                    <col className="w-64" />
                    {days.map((d) => <col key={d} />)}
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col" className="font-normal">พนักงาน ({rows.length})</th>
                      {days.map((d, i) => (
                        <th key={d} scope="col" className={`text-center font-normal ${d === today ? "bg-blue-50 text-blue-800" : ""}`} aria-current={d === today ? "date" : undefined}>
                          <span className="font-semibold">{DAY_LABELS[i]}</span> {thaiShortDate(d)}
                          {d === today && <span className="block text-xs">วันนี้</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ e, cells }) => (
                      <tr key={e.code}>
                        <th scope="row" className="font-normal">
                          <Link href={employeeHref(e.code)} className="link-hover font-medium text-primary">{fullName(e)}</Link>
                          <span className="block truncate text-xs text-muted">
                            {e.nickname ? `${e.nickname} · ` : ""}{TYPE_LABEL[e.type]}{siteId === "all" ? ` · ${siteName(e.siteId)}` : ""}
                          </span>
                        </th>
                        {cells.map((c, i) => (
                          <td key={days[i]} className={`text-center ${days[i] === today ? "bg-blue-50" : ""}`}>
                            {c.kind === "shift" && (
                              <button
                                type="button"
                                aria-label={`${fullName(e)} ${thaiDate(days[i])} กะ ${timeLabel(e.shift)} กดเพื่อบันทึกลา`}
                                title="กดเพื่อบันทึกลา"
                                className="cursor-pointer rounded bg-blue-100 px-1.5 py-0.5 text-xs tabular-nums text-blue-900 hover:bg-blue-200 hover:ring-1 hover:ring-blue-400"
                                onClick={() => setOpen({ code: e.code, date: days[i] })}
                              >
                                {timeLabel(e.shift)}
                              </button>
                            )}
                            {c.kind === "leave" && (
                              <button
                                type="button"
                                aria-label={`${fullName(e)} ${thaiDate(days[i])} ${LEAVE_LABEL[c.leave.type]} กดเพื่อดูหรือยกเลิก`}
                                title={c.leave.note}
                                className="cursor-pointer rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900 hover:bg-amber-200 hover:ring-1 hover:ring-amber-400"
                                onClick={() => setOpen({ code: e.code, date: days[i] })}
                              >
                                {LEAVE_LABEL[c.leave.type]}
                              </button>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" className="font-normal">มีกะ (คน)</th>
                      {staffed.map((n, i) => (
                        <td key={days[i]} className={`text-center text-sm tabular-nums ${n === 0 ? "bg-red-50 font-semibold text-red-700" : "text-base-content"}`}>
                          {n === 0 ? "0 ไม่มีใคร" : n}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <p className="border-t border-base-300 px-5 py-3 text-xs text-muted">กดช่องกะเพื่อบันทึกลา ลาล่วงหน้าให้เลื่อนไปสัปดาห์นั้นแล้วกดวันแรกที่ลา แก้กะได้ที่หน้าพนักงาน กดชื่อเพื่อไปหน้านั้น</p>
          </section>
        )}
      </AppShell>

      {open && openEmployee && (
        <LeaveDialog
          key={`${open.code}-${open.date}`}
          employee={openEmployee}
          date={open.date}
          today={today}
          initialDraft={preset ? initialLeaveDraft : undefined}
          showErrors={preset && showErrors}
          initialConfirm={preset && initialConfirmCancel}
          onAdd={(leave) => run(open.code, { type: "addLeave", leave })}
          onCancelLeave={(id) => run(open.code, { type: "cancelLeave", id })}
          onClose={close}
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
