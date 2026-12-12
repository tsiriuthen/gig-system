import { addDays } from "../dashboard/thaiDate";
import { EMPLOYEES } from "../employees/sample";
import { datesBetween, leaveOn, worksOn, type Employee } from "../employees/types";
import { TODAY } from "../sample-data";
import { clock, minutes, roundQuarter, type TimeEntry } from "../time-entries/types";

/** Stable pseudo-random 0–99 from a string, so stories look the same every time. */
function roll(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Math.abs(h) % 100;
}

/** Entries before this date are already adjusted; later ones still wait (R7-Q1, R9-Q3). */
const ADJUSTED_UNTIL = "2026-11-24";

/**
 * A month of clocking for each employee, from 1 Nov to yesterday: on most shift days on time,
 * some late, a few leaving early, permanent staff now and then absent. Leave days have no entry.
 */
export function monthOfEntries(employees: Employee[], from = "2026-11-01", to = addDays(TODAY, -1)): TimeEntry[] {
  const out: TimeEntry[] = [];
  for (const emp of employees) {
    for (const date of datesBetween(from, to)) {
      if (!worksOn(emp, date) || leaveOn(emp, date)) continue;
      const r = roll(emp.code + date);
      const r2 = roll(date + emp.code);
      if (r < (emp.type === "permanent" ? 4 : 2)) continue; // absent
      const start = minutes(emp.shift.start);
      const end = minutes(emp.shift.end);
      const inAt = r < 16 ? start + 16 + (r2 % 30) : start - (r2 % 10);
      const outAt = r2 % 13 === 0 ? end - 30 - (r % 60) : end + (r % 8);
      const auto = r2 === 99;
      const temp = emp.type === "temp";
      const status: TimeEntry["status"] = auto ? "auto_closed" : temp && date <= ADJUSTED_UNTIL ? "edited" : "normal";
      const inT = clock(inAt);
      const outT = auto ? clock(end + 240) : clock(outAt);
      out.push({
        id: `rp-${emp.code}-${date}`,
        employeeCode: emp.code, firstName: emp.firstName, lastName: emp.lastName, nickname: emp.nickname, employeeType: emp.type,
        siteId: emp.siteId, date, shift: { start: emp.shift.start, end: emp.shift.end },
        in: status === "edited" ? roundQuarter(inT) : inT, inMethod: "qr",
        out: status === "edited" ? roundQuarter(outT) : outT, outMethod: auto ? "auto" : "qr",
        original: status === "edited" ? { in: inT, out: outT } : undefined,
        breaks: [{ start: clock(start + 180), end: clock(start + 240) }],
        status, history: [],
      });
    }
  }
  return out;
}

export const REPORT_ENTRIES = monthOfEntries(EMPLOYEES);

const FIRST = ["ภานุ", "ศิริพร", "อรรถพล", "กมลวรรณ", "เอกชัย", "พิมพ์ชนก", "ชยพล", "นภัสสร", "วีระ", "ขวัญใจ", "ธีรวัฒน์", "สุดารัตน์"];
const LAST = ["ใจงาม", "มั่นคง", "สุขเจริญ", "ทองดี", "วงศ์ไทย", "ศรีสุข", "พึ่งบุญ"];
const SITES = ["siam", "ari", "thonglor"];

/** 150 people at three sites, for paging and search. */
export const MANY_EMPLOYEES: Employee[] = [
  ...EMPLOYEES,
  ...Array.from({ length: 150 }, (_, i): Employee => {
    const permanent = i % 3 === 0;
    const siteId = SITES[i % 3];
    return {
      code: `EMP-${String(500 + i).padStart(4, "0")}`,
      type: permanent ? "permanent" : "temp",
      firstName: FIRST[i % FIRST.length], lastName: LAST[i % LAST.length],
      phone: "0800000000", email: `many${i}@example.com`,
      siteId, positionId: "server",
      shift: permanent ? { days: [1, 2, 3, 4, 5, 6], start: "10:00", end: "19:00" } : { days: [0, 1, 2, 3, 4], start: "09:00", end: "17:00" },
      terms: permanent ? [] : [{ siteId, positionId: "server", start: "2026-10-15", end: "2026-12-31", rate: 60, approvedBy: "ปกรณ์ มีสุข", approvedAt: "2026-10-13" }],
      startDate: permanent ? "2025-01-01" : undefined,
      pinSet: true, history: [],
    };
  }),
];

export const MANY_ENTRIES = monthOfEntries(MANY_EMPLOYEES);
