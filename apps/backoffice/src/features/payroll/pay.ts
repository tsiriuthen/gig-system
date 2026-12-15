import { addDays } from "../dashboard/thaiDate";
import { fullName, type Employee, type Term } from "../employees/types";
import type { Role } from "../shell/nav";
import { breakMinutes, needsAdjust, worked, type TimeEntry } from "../time-entries/types";

/** One approval: one temporary employee, one month, one document (R15-Q3, R15-Q5). */
export interface PayApproval {
  code: string;
  /** "YYYY-MM" */
  month: string;
  /** Document number, shown on the PDF. */
  docNo: string;
  minutes: number;
  wage: number;
  at: string;
  by: string;
  /** The days as approved: the document never changes (from the API; stories work them out). */
  lines?: PayLine[];
  /** An admin undid it, with a reason (R15-Q2). The entries are unlocked; a new approval gets a new number. */
  revoked?: { at: string; by: string; reason: string };
}

export type PayStatus = "approved" | "toAdjust" | "waiting" | "notEnded" | "ready";

export const PAY_STATUS: Record<PayStatus, { label: string; tone: string }> = {
  approved: { label: "อนุมัติแล้ว", tone: "bg-green-100 text-green-800" },
  ready: { label: "พร้อมอนุมัติ", tone: "bg-blue-100 text-blue-800" },
  toAdjust: { label: "รอปรับเวลา", tone: "bg-amber-100 text-amber-900" },
  waiting: { label: "รอตัดสินคำขอ", tone: "bg-amber-100 text-amber-900" },
  notEnded: { label: "ยังไม่จบ", tone: "bg-base-200 text-muted" },
};

/** One worked day on the document. */
export interface PayLine {
  date: string;
  in: string;
  out: string;
  breakMinutes: number;
  minutes: number;
  rate: number;
  wage: number;
}

/** A temporary employee's month: hours, wage and whether it can be approved. */
export interface PayRow {
  code: string;
  name: string;
  nickname?: string;
  siteId: string;
  positionId: string;
  month: string;
  /** Adjusted hours only (R7-Q1, R9-Q3). */
  minutes: number;
  /** Rates used this month; two when a new term started mid-month (R3-Q3). */
  rates: number[];
  /** Not rounded; two decimals (R15-Q4). */
  wage: number;
  lines: PayLine[];
  toAdjust: number;
  /** Offsite requests not decided, or still clocked in. */
  waiting: number;
  /** Last day of a term inside this month, or the month's end. */
  endsOn: string;
  status: PayStatus;
  approval?: PayApproval;
  /** Earlier approvals that an admin undid. */
  revoked: PayApproval[];
}

export const monthEnd = (month: string) => addDays(`${addMonth(month, 1)}-01`, -1);

export function addMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

const termOn = (e: Employee, date: string): Term | undefined =>
  e.terms.find((t) => t.start <= date && date <= t.end) ?? e.terms[e.terms.length - 1];

/** Baht with two decimals: 4,523.75 */
export const baht = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Worked minutes × rate per hour, kept to the satang (R15-Q4). */
const wageOf = (minutes: number, rate: number) => Math.round((minutes * rate * 100) / 60) / 100;

export function payRows(
  employees: Employee[], entries: TimeEntry[], approvals: PayApproval[], month: string, today: string,
): PayRow[] {
  const end = monthEnd(month);
  const rows: PayRow[] = [];
  for (const emp of employees) {
    if (emp.type !== "temp") continue;
    const mine = entries.filter((e) => e.employeeCode === emp.code && e.date.startsWith(month));
    const terms = emp.terms.filter((t) => t.start <= end && t.end >= `${month}-01`);
    if (mine.length === 0 && terms.length === 0) continue;
    const done = mine.filter((e) => e.status === "edited");
    const lines: PayLine[] = done.map((e) => {
      const minutes = worked(e.in, e.out, e.breaks) ?? 0;
      const rate = termOn(emp, e.date)?.rate ?? 0;
      return { date: e.date, in: e.in, out: e.out ?? "", breakMinutes: breakMinutes(e.breaks), minutes, rate, wage: wageOf(minutes, rate) };
    }).sort((a, b) => a.date.localeCompare(b.date));
    // The month can be approved once it is over, or once the person's last term in it has ended (R15-Q1).
    const lastEnd = terms.reduce((d, t) => (t.end > d ? t.end : d), "");
    const endsOn = lastEnd && lastEnd < end ? lastEnd : end;
    const over = endsOn < today;
    const history = approvals.filter((a) => a.code === emp.code && a.month === month);
    const approval = history.find((a) => !a.revoked);
    const toAdjust = mine.filter(needsAdjust).length;
    const waiting = mine.filter((e) => e.status === "open" || (e.status === "pending" && e.pending?.kind === "offsite")).length;
    const status: PayStatus = approval ? "approved" : !over ? "notEnded" : toAdjust ? "toAdjust" : waiting ? "waiting" : "ready";
    const minutes = approval ? approval.minutes : lines.reduce((n, l) => n + l.minutes, 0);
    const shown = approval?.lines ?? lines;
    rows.push({
      code: emp.code, name: fullName(emp), nickname: emp.nickname, siteId: emp.siteId, positionId: emp.positionId, month,
      minutes,
      rates: [...new Set(shown.map((l) => l.rate))].sort((a, b) => a - b),
      wage: approval ? approval.wage : Math.round(lines.reduce((n, l) => n + l.wage, 0) * 100) / 100,
      lines: shown, toAdjust, waiting, endsOn, status, approval,
      revoked: history.filter((a) => a.revoked),
    });
  }
  return rows;
}

/** Site managers for their own sites, and admins (R1-Q2, R2-Q9). HR does not see this menu. */
export const canApprove = (role: Role, siteIds: string[], r: PayRow) =>
  role === "admin" || (role === "manager" && siteIds.includes(r.siteId));

/** Next document number: PAY-2026-11-0007 */
export const nextDocNo = (month: string, approvals: PayApproval[]) =>
  `PAY-${month}-${String(approvals.filter((a) => a.month === month).length + 1).padStart(4, "0")}`;

/** File name for one person's month (R15-Q3). */
export const fileName = (r: Pick<PayRow, "code" | "month">) => `ค่าแรง-${r.code}-${r.month}.pdf`;

/** Ready rows anywhere this user may approve: the menu badge (dashboard.md). */
export const payBadge = (rows: PayRow[], role: Role, siteIds: string[]) =>
  rows.filter((r) => r.status === "ready" && canApprove(role, siteIds, r)).length;
