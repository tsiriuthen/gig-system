"use client";

import { useMemo, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "../shell/icons";
import type { PresenceStatus } from "./DashboardScreen";
import { STATUS, statusLabel } from "./status";
import { StatusSelect } from "./StatusSelect";

export interface TodayEntry {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  siteName: string;
  /** e.g. "09:00–18:00" */
  shift: string;
  /** "HH:MM" */
  clockIn?: string;
  clockOut?: string;
  status: PresenceStatus;
}

export const PAGE_SIZES = [10, 20, 50];

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Times to filter by, every 30 minutes over 24 hours. */
export const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

/** True when the shift "HH:MM–HH:MM" covers the time, ends included; handles shifts past midnight. */
export function shiftCovers(shift: string, time: string) {
  const start = toMinutes(shift);
  const end = toMinutes(shift.slice(-5));
  const t = toMinutes(time);
  return end >= start ? t >= start && t <= end : t >= start || t <= end;
}

/** Latest clock-in first; people who haven't clocked in go last, earliest shift first. */
export function sortByLatestClockIn(a: TodayEntry, b: TodayEntry) {
  if (a.clockIn && b.clockIn) return b.clockIn.localeCompare(a.clockIn);
  if (a.clockIn) return -1;
  if (b.clockIn) return 1;
  return a.shift.localeCompare(b.shift);
}

/** Page numbers to show, with "…" gaps: 1 … 4 5 6 … 10 */
export function pageItems(current: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const around = [current - 1, current, current + 1].filter((p) => p > 1 && p < pages);
  if (current <= 3) around.push(2, 3, 4);
  if (current >= pages - 2) around.push(pages - 3, pages - 2, pages - 1);
  const mid = [...new Set(around)].filter((p) => p > 1 && p < pages).sort((a, b) => a - b);
  const out: (number | "gap")[] = [1];
  for (const p of mid) {
    const last = out[out.length - 1];
    if (typeof last === "number" && p - last > 1) out.push("gap");
    out.push(p);
  }
  if (pages - (mid[mid.length - 1] ?? 1) > 1) out.push("gap");
  out.push(pages);
  return out;
}

function formatDiff(m: number) {
  const a = Math.abs(m);
  const h = Math.floor(a / 60);
  return h > 0 ? `${h} ชม. ${a % 60} นาที` : `${a} นาที`;
}

/** Clock-in time against the shift start. Only the bracket is coloured: early green, late amber, not in yet red. */
export function ClockInCell({ entry, now }: { entry: TodayEntry; now?: string }) {
  const start = toMinutes(entry.shift);
  if (!entry.clockIn) {
    if (!now) return <span className="text-muted">–</span>;
    const over = toMinutes(now) - start;
    return (
      <span>
        <span className="text-muted">–</span>{" "}
        {over > 0 ? <span className="font-medium text-red-700">(+{formatDiff(over)})</span> : <span className="text-muted">(กะเริ่มอีก {formatDiff(over)})</span>}
      </span>
    );
  }
  const diff = toMinutes(entry.clockIn) - start;
  const late = diff > 0;
  return (
    <span>
      {entry.clockIn}{" "}
      <span className={`font-medium ${late ? "text-amber-700" : "text-green-700"}`}>
        ({diff === 0 ? "ตรงเวลา" : `${late ? "+" : "-"}${formatDiff(diff)}`})
      </span>
    </span>
  );
}

function matches(e: TodayEntry, q: string) {
  if (!q) return true;
  const hay = `${e.firstName} ${e.lastName} ${e.code}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

export function TodayTable({
  entries, showSite, now, past = false, title = "พนักงานวันนี้", initialQuery = "", initialTime = "all", initialStatus = "all", initialPage = 1,
}: {
  entries: TodayEntry[]; showSite: boolean; /** Current time "HH:MM", for how long people not in yet are overdue. Leave out for a past day. */ now?: string; past?: boolean; title?: string; initialQuery?: string; /** "HH:MM": show shifts that cover this time. */ initialTime?: string; initialStatus?: PresenceStatus | "all"; initialPage?: number;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [time, setTime] = useState(initialTime);
  const [status, setStatus] = useState<PresenceStatus | "all">(initialStatus);
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);

  const rows = useMemo(
    () => entries
      .filter((e) => (time === "all" || shiftCovers(e.shift, time)) && (status === "all" || e.status === status) && matches(e, query.trim()))
      .sort(sortByLatestClockIn),
    [entries, time, status, query],
  );
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const shown = rows.slice(from, from + pageSize);
  const filtered = query.trim() !== "" || time !== "all" || status !== "all";
  const reset = () => { setQuery(""); setTime("all"); setStatus("all"); setPage(1); };

  return (
    <section aria-labelledby="today-heading" className="rounded-box border border-base-300 bg-base-100">
      <div className="flex flex-wrap items-center gap-3 border-b border-base-300 px-5 py-3">
        <h2 id="today-heading" className="mr-auto font-semibold">{title}</h2>
        {filtered && (
          <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={reset}>ล้างตัวกรอง</button>
        )}
        <label className="input input-sm w-72">
          <SearchIcon className="size-4 text-muted" />
          <input
            type="search"
            aria-label="ค้นหาชื่อ นามสกุล หรือรหัสพนักงาน"
            placeholder="ค้นหาชื่อ นามสกุล รหัสพนักงาน"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          />
        </label>
        <label className="select select-sm w-52">
          <span className="label">ทำงานเวลา</span>
          <select
            aria-label="ทำงานในเวลา"
            value={time}
            onChange={(e) => { setTime(e.target.value); setPage(1); }}
          >
            <option value="all">ทุกเวลา</option>
            {TIME_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <StatusSelect past={past} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      </div>

      {rows.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-muted">
          <p>ไม่พบพนักงานที่ตรงกับการค้นหา</p>
          <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={reset}>ล้างการค้นหา</button>
        </div>
      ) : (
        <table className="table whitespace-nowrap">
          <thead>
            <tr className="border-base-300 text-muted">
              <th>พนักงาน</th>
              {showSite && <th>สาขา</th>}
              <th>กะ</th>
              <th aria-sort="descending">เข้างาน <span aria-hidden="true" className="font-normal">↓</span></th>
              <th>ออกงาน</th>
              <th>สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((e) => (
              <tr key={e.id} className="border-base-300">
                <td><span className="font-medium">{e.firstName} {e.lastName}</span> <span className="text-xs text-muted">{e.code}</span></td>
                {showSite && <td className="text-muted">{e.siteName}</td>}
                <td className="tabular-nums">{e.shift}</td>
                <td className="tabular-nums"><ClockInCell entry={e} now={now} /></td>
                <td className="tabular-nums">{e.clockOut ?? <span className="text-muted">–</span>}</td>
                <td><span className={`badge ${STATUS[e.status].tone} border-0 font-semibold`}>{statusLabel(e.status, past)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {rows.length > 0 && (
        <nav aria-label="เลือกหน้า" className="flex flex-wrap items-center gap-4 border-t border-base-300 px-5 py-3 text-sm">
          <span className="text-muted">
            แสดง <span className="font-semibold text-base-content tabular-nums">{from + 1}–{from + shown.length}</span> จาก{" "}
            <span className="font-semibold text-base-content tabular-nums">{rows.length}</span> คน
            {filtered && <> · ทั้งหมด {entries.length} คน</>}
          </span>

          <label className="ml-auto flex items-center gap-2 text-muted">
            แถวต่อหน้า
            <select
              className="select select-xs w-16"
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            >
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>

          <div className="join">
            <button type="button" className="btn btn-sm join-item" aria-label="หน้าก่อน" disabled={current === 1} onClick={() => setPage(current - 1)}>
              <ChevronLeftIcon className="size-4" />
            </button>
            {pageItems(current, pages).map((p, i) =>
              p === "gap" ? (
                <span key={`gap${i}`} className="btn btn-sm join-item btn-disabled pointer-events-none" aria-hidden="true">…</span>
              ) : (
                <button
                  key={p}
                  type="button"
                  className={`btn btn-sm join-item min-w-9 tabular-nums ${p === current ? "btn-primary" : ""}`}
                  aria-current={p === current ? "page" : undefined}
                  aria-label={`หน้า ${p}`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              ),
            )}
            <button type="button" className="btn btn-sm join-item" aria-label="หน้าถัดไป" disabled={current === pages} onClick={() => setPage(current + 1)}>
              <ChevronRightIcon className="size-4" />
            </button>
          </div>
        </nav>
      )}
    </section>
  );
}
