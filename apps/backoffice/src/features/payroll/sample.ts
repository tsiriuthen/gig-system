import { EMPLOYEES } from "../employees/sample";
import { MANY_EMPLOYEES, MANY_ENTRIES, REPORT_ENTRIES } from "../reports/sample";
import { TODAY } from "../sample-data";
import { roundQuarter, type TimeEntry } from "../time-entries/types";
import { payRows, type PayApproval } from "./pay";

/** Adjusted as the managers would: rounded to the quarter hour (R1-Q3). */
export const adjust = (e: TimeEntry): TimeEntry =>
  e.status === "normal" || e.status === "auto_closed"
    ? { ...e, status: "edited", original: { in: e.in, out: e.out }, in: roundQuarter(e.in), out: e.out && roundQuarter(e.out) }
    : e;

const READY = ["EMP-0131", "EMP-0119", "EMP-0142"];

/**
 * November at three sites: ศุภชัย and รัชนี are ready, ธีรวัฒน์ is ready again after an admin undid his approval,
 * สมพงษ์ is approved, วิภา waits on an offsite request, the rest still have entries to adjust.
 */
export const PAY_ENTRIES: TimeEntry[] = [
  ...REPORT_ENTRIES.map((e) => (READY.includes(e.employeeCode) && e.date < "2026-12-01" ? adjust(e) : e)),
  {
    id: "pay-offsite", employeeCode: "EMP-0142", firstName: "วิภา", lastName: "รัตนชัย", nickname: "วิ", employeeType: "temp",
    siteId: "siam", date: "2026-11-30", shift: { start: "10:00", end: "16:00" },
    in: "09:58", inMethod: "offsite", out: "16:02", outMethod: "qr", breaks: [], status: "pending", pending: { kind: "offsite" }, history: [],
  },
];

const draft = (code: string) => payRows(EMPLOYEES, PAY_ENTRIES, [], "2026-11", TODAY).find((r) => r.code === code)!;

export const PAY_APPROVALS: PayApproval[] = [
  { code: "EMP-0112", month: "2026-11", docNo: "PAY-2026-11-0001", minutes: draft("EMP-0112").minutes, wage: draft("EMP-0112").wage, at: "2026-12-01", by: "อรุณี แก้วใส" },
  {
    code: "EMP-0108", month: "2026-11", docNo: "PAY-2026-11-0002", minutes: draft("EMP-0108").minutes, wage: draft("EMP-0108").wage, at: "2026-12-01", by: "ปกรณ์ มีสุข",
    revoked: { at: "2026-12-02", by: "ธนา ผู้ดูแล", reason: "อนุมัติผิดคน ต้องตรวจเวลาวันที่ 14 พ.ย. ใหม่" },
  },
];

/** 150 people, everyone's November adjusted except every fifth person. */
export const MANY_PAY_ENTRIES = MANY_ENTRIES.map((e) => (Number(e.employeeCode.slice(-3)) % 5 === 0 ? e : adjust(e)));
export { MANY_EMPLOYEES };
