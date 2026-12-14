import { addDays } from "../dashboard/thaiDate";
import { TODAY } from "../sample-data";
import type { TimeEntry } from "./types";

/** Late threshold per site in minutes, set in the Sites module; default 15 (R7-Q2). */
export const LATE_THRESHOLDS: Record<string, number> = { siam: 15, ari: 10, thonglor: 15 };

/** Months whose pay is approved, per employee: these entries are locked (C2, R15-Q5). */
export const LOCKED_MONTHS: Record<string, string[]> = { "EMP-0145": ["2026-11"] };

const ago = (d: number) => addDays(TODAY, -d);
const HR = "วรรณา ศรีสุข";

type Person = Pick<TimeEntry, "employeeCode" | "firstName" | "lastName" | "nickname" | "employeeType"> & Partial<Pick<TimeEntry, "employeeUser">>;
const P = {
  wipa: { employeeCode: "EMP-0142", firstName: "วิภา", lastName: "รัตนชัย", nickname: "วิ", employeeType: "temp" },
  anucha: { employeeCode: "EMP-0138", firstName: "อนุชา", lastName: "ดวงดี", nickname: "นุ", employeeType: "temp" },
  supachai: { employeeCode: "EMP-0131", firstName: "ศุภชัย", lastName: "แสงทอง", nickname: "ชัย", employeeType: "temp" },
  kanya: { employeeCode: "EMP-0145", firstName: "กัญญา", lastName: "ใจเย็น", nickname: "แก้ว", employeeType: "temp" },
  prasert: { employeeCode: "EMP-0127", firstName: "ประเสริฐ", lastName: "บุญยืน", nickname: "เสริฐ", employeeType: "temp" },
  nattida: { employeeCode: "EMP-0124", firstName: "ณัฐธิดา", lastName: "วงศ์ดี", nickname: "ฝน", employeeType: "temp" },
  sunanta: { employeeCode: "EMP-0015", firstName: "สุนันทา", lastName: "มีชัย", nickname: "นันท์", employeeType: "permanent" },
  pakorn: { employeeCode: "EMP-0031", firstName: "ปกรณ์", lastName: "มีสุข", employeeType: "permanent", employeeUser: "ปกรณ์ มีสุข" },
  somsak: { employeeCode: "EMP-0040", firstName: "สมศักดิ์", lastName: "ใจกว้าง", employeeType: "permanent", employeeUser: "สมศักดิ์ ใจกว้าง" },
} satisfies Record<string, Person>;

function entry(id: number, person: Person, e: Omit<TimeEntry, "id" | keyof Person | "history" | "breaks" | "inMethod"> & Partial<TimeEntry>): TimeEntry {
  return { id: `te${id}`, ...person, inMethod: "qr", breaks: [], history: [], ...e };
}

export const TIME_ENTRIES: TimeEntry[] = [
  // Forgot to clock out: closed 4 hours after the shift (clock-in-out.md).
  entry(1, P.wipa, {
    siteId: "siam", date: ago(1), shift: { start: "10:00", end: "16:00" },
    in: "09:55", out: "20:00", outMethod: "auto", breaks: [{ start: "13:00", end: "13:30" }], status: "auto_closed",
  }),
  // Scanned at Ari without clocking out at Siam.
  entry(2, P.prasert, {
    siteId: "siam", date: ago(1), shift: { start: "06:00", end: "12:00" },
    in: "06:03", out: "09:40", outMethod: "site_switch", status: "normal", siteSwitch: true,
  }),
  entry(3, P.prasert, {
    siteId: "ari", date: ago(1), shift: { start: "06:00", end: "12:00" },
    in: "09:40", inMethod: "site_switch", out: "12:05", outMethod: "qr", status: "normal",
  }),
  // A permanent employee on her day off (R7-Q3, R8-Q1).
  entry(4, P.sunanta, {
    siteId: "siam", date: ago(2),
    in: "10:04", out: "15:10", outMethod: "qr", status: "pending", pending: { kind: "noShift" },
  }),
  // Another site manager on a day without a shift: Pakorn may approve it (R1-Q6).
  entry(5, P.somsak, {
    siteId: "ari", date: ago(1),
    in: "09:30", out: "13:02", outMethod: "qr", status: "pending", pending: { kind: "noShift" },
  }),
  // The site manager's own day without a shift: someone else approves (R1-Q6).
  entry(15, P.pakorn, {
    siteId: "siam", date: ago(2),
    in: "13:00", out: "17:30", outMethod: "qr", status: "pending", pending: { kind: "noShift" },
  }),
  // A permanent employee forgot to clock out: shown as is, not adjusted (R9-Q1).
  entry(16, P.sunanta, {
    siteId: "siam", date: ago(1), shift: { start: "10:00", end: "19:00" },
    in: "09:52", out: "23:00", outMethod: "auto", breaks: [{ start: "13:00", end: "14:00" }], status: "auto_closed",
  }),
  // Waiting on the offsite page.
  entry(6, P.kanya, {
    siteId: "thonglor", date: ago(1), shift: { start: "09:00", end: "17:00" },
    in: "08:55", inMethod: "offsite", out: "17:02", outMethod: "qr", status: "pending", pending: { kind: "offsite" },
  }),
  // Working now, late past Ari's 10 minutes.
  entry(7, P.anucha, {
    siteId: "ari", date: TODAY, shift: { start: "08:00", end: "14:00" },
    in: "08:12", status: "open",
  }),
  // The site manager's own entry.
  entry(8, P.pakorn, {
    siteId: "siam", date: ago(1), shift: { start: "09:00", end: "18:00" },
    in: "08:52", out: "18:07", outMethod: "qr", breaks: [{ start: "12:00", end: "13:00" }], status: "normal",
  }),
  // Late at Siam (threshold 15).
  entry(9, P.supachai, {
    siteId: "siam", date: ago(1), shift: { start: "17:00", end: "23:00" },
    in: "17:20", out: "23:04", outMethod: "qr", breaks: [{ start: "20:00", end: "20:30" }], status: "normal",
  }),
  // 15 minutes late: not past the threshold.
  entry(10, P.supachai, {
    siteId: "siam", date: ago(2), shift: { start: "17:00", end: "23:00" },
    in: "17:15", inMethod: "code", out: "23:01", outMethod: "qr", breaks: [{ start: "20:00", end: "20:30" }], status: "normal",
  }),
  // Rounded by HR.
  entry(11, P.wipa, {
    siteId: "siam", date: ago(2), shift: { start: "10:00", end: "16:00" },
    in: "10:00", inMethod: "manual", out: "16:00", outMethod: "manual", breaks: [{ start: "13:00", end: "13:30" }], status: "edited",
    original: { in: "09:58", out: "16:06" },
    history: [{ at: ago(1), by: HR, text: "ปรับเวลา 09:58–16:06 เป็น 10:00–16:00", reason: "ปรับเป็นเลขกลม" }],
  }),
  // Offsite request turned down; fixable here (R6-Q3).
  entry(12, P.nattida, {
    siteId: "siam", date: ago(5), shift: { start: "10:00", end: "18:00" },
    in: "11:47", inMethod: "offsite", out: "18:02", outMethod: "qr", status: "rejected",
    rejectedNote: "อยู่ห่างร้านมาก ยังไม่ได้เริ่มงาน ให้ลงเวลาเมื่อมาถึงร้าน",
    history: [{ at: ago(5), by: "ปกรณ์ มีสุข", text: "ไม่อนุมัติคำขอนอกสถานที่", reason: "อยู่ห่างร้านมาก ยังไม่ได้เริ่มงาน ให้ลงเวลาเมื่อมาถึงร้าน" }],
  }),
  // Kanya's November pay is approved: locked.
  entry(13, P.kanya, {
    siteId: "thonglor", date: ago(4), shift: { start: "09:00", end: "17:00" },
    in: "08:58", out: "17:30", outMethod: "qr", breaks: [{ start: "12:00", end: "13:00" }], status: "normal",
  }),
  entry(14, P.anucha, {
    siteId: "ari", date: ago(1), shift: { start: "08:00", end: "14:00" },
    in: "07:56", out: "14:03", outMethod: "qr", breaks: [{ start: "11:00", end: "11:30" }], status: "normal",
  }),
];

const FIRST = ["ภานุ", "ศิริพร", "อรรถพล", "กมลวรรณ", "เอกชัย", "พิมพ์ชนก", "ชยพล", "นภัสสร", "วีระ", "ขวัญใจ"];
const LAST = ["ใจงาม", "มั่นคง", "สุขเจริญ", "ทองดี", "วงศ์ไทย"];
const SITES = ["siam", "ari", "thonglor"];

/** 76 entries, for paging. */
export const BUSY_ENTRIES: TimeEntry[] = [
  ...TIME_ENTRIES,
  ...Array.from({ length: 60 }, (_, i) => entry(100 + i, {
    employeeCode: `EMP-0${200 + (i % 20)}`, firstName: FIRST[i % 10], lastName: LAST[i % 5], employeeType: "temp",
  }, {
    siteId: SITES[i % 3], date: ago(1 + (i % 3)), shift: { start: "09:00", end: "17:00" },
    in: `08:${String(50 + (i % 9)).padStart(2, "0")}`, out: `17:0${i % 8}`, outMethod: "qr",
    breaks: [{ start: "12:00", end: "13:00" }], status: i % 15 === 0 ? "auto_closed" : "normal",
  })),
];
