import { addDays } from "../dashboard/thaiDate";
import { datesBetween, fullName, leaveOn, worksOn, type Employee, type EmployeeType } from "../employees/types";
import { lateBy, needsAdjust, span, worked, type TimeEntry } from "../time-entries/types";

/** Any dates the user picks (R14-Q1). ISO dates, inclusive. */
export interface Range {
  from: string;
  to: string;
}

/** Longest range, so one report can't ask for years of data at once [เสนอ]. */
export const MAX_DAYS = 366;

export function rangeError(r: Range) {
  if (!r.from || !r.to) return "เลือกวันเริ่มและวันสิ้นสุด";
  if (r.from > r.to) return "วันเริ่มต้องไม่หลังวันสิ้นสุด";
  if (datesBetween(r.from, r.to).length > MAX_DAYS) return `เลือกได้ไม่เกิน ${MAX_DAYS} วัน`;
  return "";
}

const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

/** Shortcuts beside the range: this month so far, and last month, to match monthly pay approval (R2-Q9). */
export function presets(today: string): { key: "this" | "last"; label: string; range: Range }[] {
  const lastEnd = addDays(monthStart(today), -1);
  return [
    { key: "this", label: "เดือนนี้", range: { from: monthStart(today), to: today } },
    { key: "last", label: "เดือนก่อน", range: { from: monthStart(lastEnd), to: lastEnd } },
  ];
}

/** One person's numbers over the range. Minutes throughout. */
export interface PersonRow {
  code: string;
  name: string;
  nickname?: string;
  type: EmployeeType;
  siteId: string;
  /** Days with at least one counted entry. */
  days: number;
  /** As clocked, before any adjusting (R14-Q2). */
  actual: number;
  /** Temporary staff: entries already adjusted or confirmed (R7-Q1). */
  adjusted: number;
  /** Temporary staff: entries still to adjust before pay (R9-Q3). */
  toAdjust: number;
  late: number;
  lateMinutes: number;
  lateDates: string[];
  /** Permanent staff: a shift day with no entry and no leave (R14-Q3). */
  absent: number;
  absentDates: string[];
  early: number;
  earlyMinutes: number;
}

/** Hours that count: rejected, waiting and still-open entries don't. */
const countsForHours = (e: TimeEntry) => e.status === "normal" || e.status === "edited" || e.status === "auto_closed";

/** Minutes left before the shift's end; 0 when on time or later. Closed by the system or by a scan elsewhere is not leaving early. */
export function earlyBy(e: TimeEntry) {
  if (!e.shift || !e.out || e.outMethod === "auto" || e.outMethod === "site_switch") return 0;
  const length = span(e.shift.start, e.shift.end);
  const left = span(e.shift.start, e.out);
  return left < length ? length - left : 0;
}

const asClocked = (e: TimeEntry) => worked(e.original?.in ?? e.in, e.original ? e.original.out : e.out, e.breaks) ?? 0;

export function personRows(
  entries: TimeEntry[], employees: Employee[], thresholds: Record<string, number>, range: Range, today: string,
): PersonRow[] {
  const inRange = entries.filter((e) => e.date >= range.from && e.date <= range.to);
  const days = datesBetween(range.from, range.to);
  const rows: PersonRow[] = [];
  for (const emp of employees) {
    const mine = inRange.filter((e) => e.employeeCode === emp.code);
    // Absent only on days that are over.
    const absentDates = days.filter((d) =>
      d < today && worksOn(emp, d) && !leaveOn(emp, d) && !mine.some((e) => e.date === d && e.status !== "rejected"));
    const expected = days.some((d) => worksOn(emp, d));
    if (mine.length === 0 && !expected) continue;
    const counted = mine.filter(countsForHours);
    const lateOnes = mine.filter((e) => e.status !== "rejected" && lateBy(e, thresholds[e.siteId] ?? 15) > 0);
    const earlyOnes = counted.filter((e) => earlyBy(e) > 0);
    rows.push({
      code: emp.code,
      name: fullName(emp),
      nickname: emp.nickname,
      type: emp.type,
      siteId: emp.siteId,
      days: new Set(counted.map((e) => e.date)).size,
      actual: counted.reduce((n, e) => n + asClocked(e), 0),
      adjusted: counted.filter((e) => e.status === "edited").reduce((n, e) => n + (worked(e.in, e.out, e.breaks) ?? 0), 0),
      toAdjust: mine.filter(needsAdjust).length,
      late: lateOnes.length,
      lateMinutes: lateOnes.reduce((n, e) => n + lateBy(e, thresholds[e.siteId] ?? 15), 0),
      lateDates: lateOnes.map((e) => e.date).sort(),
      absent: emp.type === "permanent" ? absentDates.length : 0,
      absentDates: emp.type === "permanent" ? absentDates : [],
      early: earlyOnes.length,
      earlyMinutes: earlyOnes.reduce((n, e) => n + earlyBy(e), 0),
    });
  }
  return rows;
}

export interface SiteRow {
  siteId: string;
  people: number;
  actual: number;
  adjusted: number;
  toAdjust: number;
  late: number;
  absent: number;
  early: number;
}

/** Totals per site, from the people rows of the employees who belong there. */
export function siteRows(rows: PersonRow[], siteIds: string[]): SiteRow[] {
  return siteIds.map((siteId) => {
    const here = rows.filter((r) => r.siteId === siteId);
    const sum = (k: keyof Pick<PersonRow, "actual" | "adjusted" | "toAdjust" | "late" | "absent" | "early">) => here.reduce((n, r) => n + r[k], 0);
    return {
      siteId, people: here.length,
      actual: sum("actual"), adjusted: sum("adjusted"), toAdjust: sum("toAdjust"), late: sum("late"), absent: sum("absent"), early: sum("early"),
    };
  }).filter((s) => s.people > 0);
}

/** "86:20" */
export const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
