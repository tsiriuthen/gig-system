"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { DateField } from "@gig/ui";
import { RefreshIcon, SearchIcon } from "../shell/icons";
import { Pagination } from "../shell/Pagination";
import type { NavKey, Role } from "../shell/nav";
import { thaiShortDate } from "../dashboard/thaiDate";
import { TYPE_LABEL, type Employee, type EmployeeType } from "../employees/types";
import type { TimeEntry } from "../time-entries/types";
import { hm, personRows, presets, rangeError, siteRows, type PersonRow, type Range, type SiteRow } from "./report";

export type ReportTab = "people" | "late" | "sites";
type SortKey = string;
export interface ReportSort {
  key: SortKey;
  desc: boolean;
}

export interface ReportsScreenProps {
  role: Role;
  userName: string;
  /** The sites this user can see; a site manager only their own (A1). */
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  employees: Employee[];
  entries: TimeEntry[];
  /** Late threshold per site, from the Sites module (R7-Q2). */
  thresholds: Record<string, number>;
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  initialType?: EmployeeType;
  initialTab?: ReportTab;
  initialRange?: Range;
  initialQuery?: string;
  initialSort?: ReportSort;
  /** A valid range was chosen: the page loads its entries. */
  onRangeChange?: (range: Range) => void;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

const card = "rounded-box border border-base-300 bg-base-100";

const TAB_LABEL: Record<EmployeeType, Record<ReportTab, string>> = {
  temp: { people: "ชั่วโมงรายคน", late: "มาสาย", sites: "ต่อสาขา" },
  permanent: { people: "KPI รายคน", late: "มาสาย", sites: "ต่อสาขา" },
};

const DEFAULT_SORT: Record<ReportTab, ReportSort> = {
  people: { key: "name", desc: false },
  late: { key: "late", desc: true },
  sites: { key: "site", desc: false },
};

interface Column<T> {
  key: SortKey;
  label: string;
  value: (r: T) => number | string;
  cell?: (r: T) => ReactNode;
  total?: ReactNode;
  numeric?: boolean;
}

const Num = ({ n, warn = false, title }: { n: number; warn?: boolean; title?: string }) =>
  n === 0 ? <span className="text-muted">0</span> : <span className={warn ? "font-semibold text-red-700" : ""} title={title}>{n}</span>;

const days = (dates: string[]) => dates.map(thaiShortDate).join(", ");

/** Reports (layout A): one tab per question, temporary and permanent staff switched on the same page (reports.md). */
export function ReportsScreen({
  role, userName, sites, siteId, today, employees, entries, thresholds, badges = {}, state = "ready",
  initialType = "temp", initialTab = "people", initialRange, initialQuery = "", initialSort,
  onRangeChange, onSiteChange, onRetry, onSignOut,
}: ReportsScreenProps) {
  const quick = presets(today);
  const [type, setType] = useState<EmployeeType>(initialType);
  const [tab, setTab] = useState<ReportTab>(initialTab);
  const [range, setRangeState] = useState<Range>(initialRange ?? quick[0].range);
  const setRange = (r: Range) => {
    setRangeState(r);
    if (!rangeError(r)) onRangeChange?.(r);
  };
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState<ReportSort>(initialSort ?? DEFAULT_SORT[initialTab]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const visibleSites = sites.filter((s) => siteId === "all" || s.id === siteId).map((s) => s.id);
  const error = rangeError(range);

  const scoped = employees.filter((e) => e.type === type && visibleSites.includes(e.siteId));
  const all = error ? [] : personRows(entries, scoped, thresholds, range, today);
  const q = query.trim().toLowerCase();
  const people = all.filter((r) => !q || r.name.toLowerCase().includes(q) || (r.nickname ?? "").toLowerCase().includes(q) || r.code.toLowerCase().includes(q));
  const toAdjust = all.reduce((n, r) => n + r.toAdjust, 0);
  const temp = type === "temp";

  const reset = () => setPage(1);
  const chooseTab = (t: ReportTab) => { setTab(t); setSort(DEFAULT_SORT[t]); reset(); };

  const total = (k: keyof PersonRow, rows: PersonRow[]) => rows.reduce((n, r) => n + (r[k] as number), 0);

  const person: Column<PersonRow> = {
    key: "name", label: "พนักงาน", value: (r) => r.name,
    cell: (r) => (
      <>
        <Link href={`/employees/${r.code}`} className="font-medium hover:underline">{r.name}</Link>
        {r.nickname && <span className="text-muted"> ({r.nickname})</span>}
        <div className="text-xs text-muted tabular-nums">{r.code}</div>
      </>
    ),
  };
  const site: Column<PersonRow> = { key: "site", label: "สาขา", value: (r) => siteName(r.siteId), cell: (r) => siteName(r.siteId) };

  const peopleCols: Column<PersonRow>[] = temp
    ? [
      person, site,
      { key: "days", label: "วันทำงาน", value: (r) => r.days, numeric: true },
      { key: "actual", label: "ชม.จริง", value: (r) => r.actual, cell: (r) => hm(r.actual), numeric: true },
      { key: "adjusted", label: "ชม.ปรับแล้ว", value: (r) => r.adjusted, cell: (r) => hm(r.adjusted), numeric: true },
      {
        key: "toAdjust", label: "รอปรับ", value: (r) => r.toAdjust, numeric: true,
        cell: (r) => r.toAdjust ? <span className="badge badge-sm border-0 bg-amber-100 text-amber-900">{r.toAdjust} รายการ</span> : <span className="text-muted">–</span>,
      },
    ]
    : [
      person, site,
      { key: "days", label: "วันทำงาน", value: (r) => r.days, numeric: true },
      { key: "actual", label: "ชั่วโมง", value: (r) => r.actual, cell: (r) => hm(r.actual), numeric: true },
      { key: "late", label: "สาย (ครั้ง)", value: (r) => r.late, cell: (r) => <Num n={r.late} warn={r.late >= 3} title={days(r.lateDates)} />, numeric: true },
      { key: "lateMinutes", label: "นาทีสาย", value: (r) => r.lateMinutes, cell: (r) => <Num n={r.lateMinutes} />, numeric: true },
      { key: "absent", label: "ขาด (วัน)", value: (r) => r.absent, cell: (r) => <Num n={r.absent} warn title={days(r.absentDates)} />, numeric: true },
      { key: "early", label: "ออกก่อน (ครั้ง)", value: (r) => r.early, cell: (r) => <Num n={r.early} title={`รวม ${r.earlyMinutes} นาที`} />, numeric: true },
    ];

  const lateCols: Column<PersonRow>[] = [
    person, site,
    { key: "late", label: "ครั้ง", value: (r) => r.late, cell: (r) => <Num n={r.late} warn={r.late >= 3} />, numeric: true },
    { key: "lateMinutes", label: "นาทีรวม", value: (r) => r.lateMinutes, numeric: true },
    { key: "avg", label: "เฉลี่ยต่อครั้ง", value: (r) => Math.round(r.lateMinutes / r.late), cell: (r) => `${Math.round(r.lateMinutes / r.late)} นาที`, numeric: true },
    { key: "dates", label: "วันที่สาย", value: (r) => r.lateDates[0] ?? "", cell: (r) => <span className="whitespace-normal text-xs">{days(r.lateDates)}</span> },
  ];

  const sitesData = siteRows(people, visibleSites);
  const siteCol: Column<SiteRow> = { key: "site", label: "สาขา", value: (r) => siteName(r.siteId), cell: (r) => <span className="font-medium">{siteName(r.siteId)}</span> };
  const siteCols: Column<SiteRow>[] = temp
    ? [
      siteCol,
      { key: "people", label: "คน", value: (r) => r.people, numeric: true },
      { key: "actual", label: "ชม.จริง", value: (r) => r.actual, cell: (r) => hm(r.actual), numeric: true },
      { key: "adjusted", label: "ชม.ปรับแล้ว", value: (r) => r.adjusted, cell: (r) => hm(r.adjusted), numeric: true },
      { key: "toAdjust", label: "รอปรับ (รายการ)", value: (r) => r.toAdjust, cell: (r) => <Num n={r.toAdjust} />, numeric: true },
      { key: "late", label: "สาย (ครั้ง)", value: (r) => r.late, cell: (r) => <Num n={r.late} />, numeric: true },
    ]
    : [
      siteCol,
      { key: "people", label: "คน", value: (r) => r.people, numeric: true },
      { key: "actual", label: "ชั่วโมง", value: (r) => r.actual, cell: (r) => hm(r.actual), numeric: true },
      { key: "late", label: "สาย (ครั้ง)", value: (r) => r.late, cell: (r) => <Num n={r.late} />, numeric: true },
      { key: "absent", label: "ขาด (วัน)", value: (r) => r.absent, cell: (r) => <Num n={r.absent} warn />, numeric: true },
      { key: "early", label: "ออกก่อน (ครั้ง)", value: (r) => r.early, cell: (r) => <Num n={r.early} />, numeric: true },
    ];

  const lateRows = people.filter((r) => r.late > 0);

  function sorted<T>(rows: T[], cols: Column<T>[]) {
    const col = cols.find((c) => c.key === sort.key) ?? cols[0];
    return [...rows].sort((a, b) => {
      const x = col.value(a);
      const y = col.value(b);
      const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "th");
      return sort.desc ? -d : d;
    });
  }

  function table<T extends { siteId: string }>(rows: T[], cols: Column<T>[], keyOf: (r: T) => string, totals?: Partial<Record<SortKey, ReactNode>>, paged = true) {
    const ordered = sorted(rows, cols);
    const pages = Math.max(1, Math.ceil(ordered.length / pageSize));
    const current = Math.min(page, pages);
    const from = paged ? (current - 1) * pageSize : 0;
    const shown = paged ? ordered.slice(from, from + pageSize) : ordered;
    return (
      <>
        <div className="overflow-x-auto">
          <table className="table whitespace-nowrap">
            <thead>
              <tr className="border-base-300 text-muted">
                {cols.map((c) => {
                  const on = sort.key === c.key;
                  return (
                    <th key={c.key} className={c.numeric ? "text-right" : ""} aria-sort={on ? (sort.desc ? "descending" : "ascending") : undefined}>
                      <button
                        type="button"
                        className={`inline-flex items-center gap-1 hover:text-base-content ${on ? "text-base-content" : ""}`}
                        onClick={() => { setSort({ key: c.key, desc: on ? !sort.desc : !!c.numeric }); reset(); }}
                      >
                        {c.label}
                        <span aria-hidden="true" className={on ? "" : "invisible"}>{sort.desc ? "↓" : "↑"}</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={keyOf(r)} className="border-base-300">
                  {cols.map((c) => <td key={c.key} className={c.numeric ? "text-right tabular-nums" : ""}>{c.cell ? c.cell(r) : c.value(r)}</td>)}
                </tr>
              ))}
            </tbody>
            {totals && (
              <tfoot>
                <tr className="border-t border-base-300 bg-base-200 text-sm font-semibold text-base-content">
                  {cols.map((c, i) => <td key={c.key} className={c.numeric ? "text-right tabular-nums" : ""}>{i === 0 ? "รวม" : totals[c.key] ?? ""}</td>)}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {paged && (
          <Pagination
            from={from}
            shown={shown.length}
            total={ordered.length}
            unit="คน"
            page={current}
            pages={pages}
            pageSize={pageSize}
            onPage={setPage}
            onPageSize={(n) => { setPageSize(n); reset(); }}
          />
        )}
      </>
    );
  }

  const empty = (text: string) => (
    <div className="px-5 py-14 text-center text-sm text-muted">
      <p>{text}</p>
      {q && <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setQuery("")}>ล้างการค้นหา</button>}
    </div>
  );

  const peopleTotals = (rows: PersonRow[]) => ({
    days: total("days", rows), actual: hm(total("actual", rows)), adjusted: hm(total("adjusted", rows)),
    toAdjust: total("toAdjust", rows) ? `${total("toAdjust", rows)} รายการ` : "–",
    late: total("late", rows), lateMinutes: total("lateMinutes", rows), absent: total("absent", rows), early: total("early", rows),
  });

  const body = () => {
    if (error) return <div role="alert" className="px-5 py-14 text-center text-sm text-red-700">{error}</div>;
    if (tab === "people") {
      if (people.length === 0) return empty(q ? `ไม่พบพนักงานที่ตรงกับ "${query}"` : `ไม่มีพนักงาน${TYPE_LABEL[type]}ที่ทำงานในช่วงนี้`);
      return table(people, peopleCols, (r) => r.code, peopleTotals(people));
    }
    if (tab === "late") {
      if (lateRows.length === 0) return empty(q ? `ไม่พบพนักงานที่ตรงกับ "${query}"` : "ไม่มีใครมาสายในช่วงนี้");
      return table(lateRows, lateCols, (r) => r.code, peopleTotals(lateRows));
    }
    if (sitesData.length === 0) return empty(q ? `ไม่พบพนักงานที่ตรงกับ "${query}"` : `ไม่มีพนักงาน${TYPE_LABEL[type]}ที่ทำงานในช่วงนี้`);
    const sum = (k: keyof SiteRow) => sitesData.reduce((n, r) => n + (r[k] as number), 0);
    return table(sitesData, siteCols, (r) => r.siteId, {
      people: sum("people"), actual: hm(sum("actual")), adjusted: hm(sum("adjusted")), toAdjust: sum("toAdjust"),
      late: sum("late"), absent: sum("absent"), early: sum("early"),
    }, false);
  };

  return (
    <div className="relative h-full">
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="reports"
        title="รายงาน"
        badges={badges}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className={`flex flex-col items-center gap-4 ${card} px-6 py-16 text-center`}>
            <p className="font-semibold">โหลดรายงานไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}><RefreshIcon className="size-4" />ลองอีกครั้ง</button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div role="radiogroup" aria-label="ประเภทพนักงาน" className="join">
                {(["temp", "permanent"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={type === t}
                    className={`btn join-item btn-sm ${type === t ? "btn-primary" : "btn-outline border-base-300"}`}
                    onClick={() => { setType(t); setSort(DEFAULT_SORT[tab]); reset(); }}
                  >
                    พนักงาน{TYPE_LABEL[t]}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2" aria-label="ช่วงวันที่" role="group">
                <DateField label="วันเริ่ม" size="sm" value={range.from} today={today} invalid={!!error && range.from > range.to} onChange={(d) => { setRange({ ...range, from: d }); reset(); }} />
                <span className="text-muted">–</span>
                <DateField label="วันสิ้นสุด" size="sm" value={range.to} today={today} invalid={!!error && range.from > range.to} onChange={(d) => { setRange({ ...range, to: d }); reset(); }} />
              </div>
              {quick.map((p) => {
                const on = p.range.from === range.from && p.range.to === range.to;
                return (
                  <button key={p.key} type="button" aria-pressed={on} className={`btn btn-sm ${on ? "btn-active" : "btn-ghost"}`} onClick={() => { setRange(p.range); reset(); }}>
                    {p.label}
                  </button>
                );
              })}
              <label className="input input-sm ml-auto w-64">
                <SearchIcon className="size-4 text-muted" />
                <input type="search" aria-label="ค้นหาพนักงาน" placeholder="ค้นหาชื่อ ชื่อเล่น หรือรหัส" value={query} onChange={(e) => { setQuery(e.target.value); reset(); }} />
              </label>
            </div>

            {temp && toAdjust > 0 && !error && state === "ready" && (
              <div role="status" className="flex flex-wrap items-center gap-3 rounded-box bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <p className="mr-auto">ยังมี {toAdjust} รายการที่รอปรับเวลา ชั่วโมงปรับแล้วจึงยังไม่ครบ ค่าแรงคิดจากชั่วโมงปรับแล้ว</p>
                <Link href="/time-entries" className="btn btn-outline btn-sm border-amber-300 bg-white">ไปที่รายการลงเวลา</Link>
              </div>
            )}

            <section className={card} aria-label={`รายงาน${TAB_LABEL[type][tab]}`}>
              <div role="tablist" aria-label="ชนิดรายงาน" className="flex gap-1 border-b border-base-300 px-3 pt-2">
                {(["people", "late", "sites"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={t === tab}
                    className={`-mb-px border-b-2 px-3 py-2.5 text-sm ${t === tab ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-base-content"}`}
                    onClick={() => chooseTab(t)}
                  >
                    {TAB_LABEL[type][t]}
                  </button>
                ))}
                <p className="ml-auto self-center text-xs text-muted">
                  {temp
                    ? "ชม.จริง = ตามที่ลงเวลา หักพัก · ชม.ปรับแล้ว = หลังปรับเป็นเลขกลม"
                    : `สายตามเกณฑ์ของแต่ละสาขา · ขาด = วันที่มีกะแต่ไม่ลงเวลาและไม่ได้ลา`}
                </p>
              </div>
              {state === "loading" ? (
                <div className="space-y-2 p-5" aria-busy="true">
                  {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-8" />)}
                </div>
              ) : body()}
            </section>
          </div>
        )}
      </AppShell>
    </div>
  );
}
