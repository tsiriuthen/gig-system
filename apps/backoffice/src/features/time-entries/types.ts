import type { Role } from "../shell/nav";
import type { EmployeeType } from "../employees/types";

/** See docs/requirements/backoffice/time-entries.md */
export type EntryStatus = "open" | "normal" | "auto_closed" | "pending" | "rejected" | "edited";

export const ENTRY_STATUS: Record<EntryStatus, { label: string; tone: string }> = {
  open: { label: "ทำงานอยู่", tone: "bg-green-100 text-green-900" },
  normal: { label: "ปกติ", tone: "bg-stone-100 text-stone-700" },
  auto_closed: { label: "ระบบปิดให้", tone: "bg-red-100 text-red-900" },
  pending: { label: "รออนุมัติ", tone: "bg-amber-100 text-amber-900" },
  rejected: { label: "ไม่อนุมัติ", tone: "bg-stone-200 text-stone-800" },
  edited: { label: "ปรับเวลาแล้ว", tone: "bg-sky-100 text-sky-900" },
};

export type Method = "qr" | "code" | "offsite" | "site_switch" | "auto" | "manual";

export const METHOD_LABEL: Record<Method, string> = {
  qr: "สแกน QR",
  code: "พิมพ์รหัสที่ Station",
  offsite: "นอกสถานที่",
  site_switch: "ย้ายสาขา",
  auto: "ระบบปิดให้",
  manual: "แก้ใน backoffice",
};

export interface Break {
  start: string;
  end: string;
}

export interface EntryChange {
  /** ISO date */
  at: string;
  by: string;
  text: string;
  reason?: string;
}

/** Waiting for someone to decide: a permanent employee's day without a shift (R7-Q3, R9-Q2), or an offsite request, decided on its own page. */
export type EntryPending = { kind: "noShift" } | { kind: "offsite" };

/** One clock-in at one site (clock-in-out.md). Times are "HH:MM"; an out time before the in time is the next day. */
export interface TimeEntry {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  nickname?: string;
  employeeType: EmployeeType;
  siteId: string;
  /** ISO date of the clock-in. */
  date: string;
  /** Missing on a day without a shift (permanent employees only, R8-Q1). */
  shift?: { start: string; end: string };
  in: string;
  inMethod: Method;
  out?: string;
  outMethod?: Method;
  breaks: Break[];
  /** The times as clocked, kept when the entry is adjusted (reports.md: actual vs adjusted hours). */
  original?: { in: string; out?: string };
  status: EntryStatus;
  pending?: EntryPending;
  /** Closed by a scan at another site (`site_switch_without_clock_out`). */
  siteSwitch?: boolean;
  rejectedNote?: string;
  /** Set when the entry is a backoffice user's own, e.g. a site manager's (R1-Q6). */
  employeeUser?: string;
  history: EntryChange[];
}

export const fullName = (e: Pick<TimeEntry, "firstName" | "lastName">) => `${e.firstName} ${e.lastName}`;

export const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export const clock = (m: number) => {
  const d = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(d / 60)).padStart(2, "0")}:${String(d % 60).padStart(2, "0")}`;
};

/** Minutes from a to b, past midnight when b is earlier. */
export const span = (a: string, b: string) => {
  const d = minutes(b) - minutes(a);
  return d < 0 ? d + 1440 : d;
};

export const breakMinutes = (breaks: Break[]) => breaks.reduce((n, b) => n + span(b.start, b.end), 0);

/** Worked minutes: out − in − breaks, actual time even past the shift (R1-Q4, R3-Q2). */
export const worked = (inT: string, out: string | undefined, breaks: Break[]) =>
  out === undefined ? undefined : Math.max(0, span(inT, out) - breakMinutes(breaks));

/** "8:30 ชม." */
export const hoursLabel = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} ชม.`;

/** Only these count towards hours (time-entries.md). */
export const counts = (e: TimeEntry) => e.status === "normal" || e.status === "edited";

/** Minutes late past the site's threshold, or 0 (R2-Q4, R7-Q2). */
export function lateBy(e: TimeEntry, threshold: number) {
  // Arriving from another site mid-shift is not late.
  if (!e.shift || e.inMethod === "site_switch") return 0;
  const d = minutes(e.in) - minutes(e.shift.start);
  return d > threshold ? d : 0;
}

/** The nearest quarter hour (R1-Q3); the user picks when to use it (R2-Q2). */
export const roundQuarter = (t: string) => clock(Math.round(minutes(t) / 15) * 15);

/** The employee's pay for that month was approved: no more changes (C2, R15-Q5). Keyed by employee code. */
export const isLocked = (e: TimeEntry, lockedMonths: Record<string, string[]>) =>
  (lockedMonths[e.employeeCode] ?? []).includes(e.date.slice(0, 7));

/** Temporary employees' entries not yet adjusted for pay (R9-Q3). Permanent employees are paid monthly: no adjusting (R9-Q1). */
export const needsAdjust = (e: TimeEntry) => e.employeeType === "temp" && (e.status === "normal" || e.status === "auto_closed");

/** Permanent employees' days without a shift, approved for overtime requests (R7-Q3, R9-Q2). */
export const awaiting = (e: TimeEntry) => e.status === "pending" && e.pending?.kind === "noShift";

const onSite = (role: Role, siteIds: string[], e: TimeEntry) => role !== "manager" || siteIds.includes(e.siteId);

/** Temporary employees only (R9-Q1); HR and admins any site, a site manager their own sites (A1, A2). */
export const canEdit = (role: Role, siteIds: string[], e: TimeEntry) => e.employeeType === "temp" && onSite(role, siteIds, e);

/** Not the user's own entry (R1-Q6); HR any site (R6-Q1). */
export const canDecide = (role: Role, userName: string, siteIds: string[], e: TimeEntry) =>
  e.employeeUser !== userName && onSite(role, siteIds, e);
