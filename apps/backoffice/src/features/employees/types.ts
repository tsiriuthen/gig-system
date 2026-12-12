import { daysBetween, DAY_LABELS, type Applicant, type HistoryItem } from "../applicants/types";

/** See docs/requirements/backoffice/employees.md */
export type EmployeeType = "temp" | "permanent";
export type EmployeeStatus = "upcoming" | "active" | "suspended" | "ended" | "terminated";

export const TYPE_LABEL: Record<EmployeeType, string> = { temp: "ชั่วคราว", permanent: "ประจำ" };

export const EMPLOYEE_STATUS: Record<EmployeeStatus, { label: string; tone: string }> = {
  upcoming: { label: "รอเริ่มงาน", tone: "bg-sky-100 text-sky-900" },
  active: { label: "ทำงานอยู่", tone: "bg-green-100 text-green-900" },
  suspended: { label: "พักงาน", tone: "bg-amber-100 text-amber-900" },
  ended: { label: "พ้นช่วงจ้าง", tone: "bg-stone-200 text-stone-800" },
  terminated: { label: "เลิกจ้าง", tone: "bg-red-100 text-red-900" },
};

/** The same hours on every working day (intake C1, R1-Q8). Times are "HH:MM"; "24:00" is midnight at the end of the day. */
export interface Shift {
  /** Indexes into DAY_LABELS. */
  days: number[];
  start: string;
  end: string;
}

/** One stretch of a temporary employee's work, with the wage locked when it was approved (R3-Q3). */
export interface Term {
  siteId: string;
  positionId: string;
  /** ISO dates */
  start: string;
  end: string;
  /** Baht per hour. */
  rate: number;
  approvedBy: string;
  approvedAt: string;
}

/** HR asks the site manager to extend a term or hire again (R5-Q2). */
export interface TermRequest {
  kind: "extend" | "rehire";
  siteId: string;
  positionId: string;
  start: string;
  end: string;
  note?: string;
  by: string;
  at: string;
}

export interface Employee {
  /** e.g. EMP-0142; also the page address. */
  code: string;
  type: EmployeeType;
  firstName: string;
  lastName: string;
  nickname?: string;
  phone: string;
  email: string;
  lineId?: string;
  /** From the application, for temporary employees. */
  birthDate?: string;
  address?: Applicant["address"];
  hasVehicle?: boolean;
  siteId: string;
  positionId: string;
  shift: Shift;
  /** Temporary employees only, oldest first. */
  terms: Term[];
  request?: TermRequest;
  /** The last request the site manager turned down, until HR sends another. */
  declined?: { kind: TermRequest["kind"]; reason: string; by: string; at: string };
  /** Set by HR. Without it the dates decide the status. */
  hold?: { kind: "suspended" | "terminated"; reason: string; by: string; at: string };
  pinSet: boolean;
  /** When the last set-PIN link went out. */
  pinSentAt?: string;
  /** The application this employee came from. */
  applicantId?: string;
  history: HistoryItem[];
}

export const fullName = (e: Pick<Employee, "firstName" | "lastName">) => `${e.firstName} ${e.lastName}`;
export const currentTerm = (e: Employee): Term | undefined => e.terms[e.terms.length - 1];

export function statusOf(e: Employee, today: string): EmployeeStatus {
  if (e.hold) return e.hold.kind;
  const t = currentTerm(e);
  if (e.type === "permanent" || !t) return "active";
  if (today < t.start) return "upcoming";
  if (today > t.end) return "ended";
  return "active";
}

/** Days left in the current term, counting today; undefined for permanent staff. */
export function daysLeft(e: Employee, today: string) {
  const t = currentTerm(e);
  return e.type === "temp" && t ? daysBetween(today, t.end) + 1 : undefined;
}

/** "จ.–ศ.", "ทุกวัน" or "ส. อา." */
export function daysLabel(days: number[]) {
  const d = [...days].sort((a, b) => a - b);
  if (d.length === 7) return "ทุกวัน";
  const run = d.length >= 3 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  return run ? `${DAY_LABELS[d[0]]}–${DAY_LABELS[d[d.length - 1]]}` : d.map((x) => DAY_LABELS[x]).join(" ");
}

export const timeLabel = (s: Shift) => `${s.start}–${s.end}`;
export const shiftLabel = (s: Shift) => `${daysLabel(s.days)} ${timeLabel(s)}`;
/** The shift runs past midnight. */
export const overnight = (s: Shift) => s.end <= s.start;

/** Half-hour steps for the time pickers. */
export const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

const SLOTS: Record<string, [string, string]> = {
  night: ["00:00", "06:00"], morning: ["06:00", "12:00"], afternoon: ["12:00", "18:00"], evening: ["18:00", "24:00"],
};

/** The first shift of a new temporary employee: the days and times they picked when applying (R5-Q1). */
export function shiftFromApplicant(ap: Pick<Applicant, "days" | "times">): Shift {
  const order = ["night", "morning", "afternoon", "evening"].filter((t) => ap.times.includes(t));
  if (order.length === 0) return { days: ap.days, start: "09:00", end: "17:00" };
  return { days: ap.days, start: SLOTS[order[0]][0], end: SLOTS[order[order.length - 1]][1] };
}

/** Problems with a shift, for the forms. */
export function shiftErrors(s: Shift) {
  return {
    days: s.days.length === 0 ? "เลือกวันทำงานอย่างน้อย 1 วัน" : "",
    time: s.start === s.end ? "เวลาเข้าและเวลาออกต้องไม่ตรงกัน" : "",
  };
}
