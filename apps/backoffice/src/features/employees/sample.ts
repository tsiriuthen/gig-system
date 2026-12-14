import { addDays } from "../dashboard/thaiDate";
import { TODAY } from "../sample-data";
import { APPLICANTS } from "../applicants/sample";
import type { Employee, Shift, Term } from "./types";

const ago = (days: number) => addDays(TODAY, -days);
const inDays = (days: number) => addDays(TODAY, days);

const HR = "วรรณา ศรีสุข";
const term = (siteId: string, positionId: string, start: number, end: number, rate: number, approvedBy: string): Term => ({
  siteId, positionId, start: inDays(start), end: inDays(end), rate, approvedBy, approvedAt: inDays(start - 2),
});

const WEEKDAYS: Shift = { days: [0, 1, 2, 3, 4], start: "09:00", end: "17:00" };

function fromApplicant(id: string, extra: Partial<Employee> & Pick<Employee, "code" | "shift" | "terms">): Employee {
  const ap = APPLICANTS.find((a) => a.id === id)!;
  const t = extra.terms[extra.terms.length - 1];
  return {
    type: "temp",
    firstName: ap.firstName,
    lastName: ap.lastName,
    nickname: ap.nickname,
    phone: ap.phone,
    email: ap.email,
    birthDate: ap.birthDate,
    idCard: ap.idCard,
    race: ap.race,
    nationality: ap.nationality,
    religion: ap.religion,
    address: ap.address,
    hasVehicle: ap.hasVehicle,
    vehicle: ap.vehicle,
    siteId: t.siteId,
    positionId: t.positionId,
    pinSet: true,
    applicantId: ap.id,
    history: [{ at: t.approvedAt, by: t.approvedBy, text: `อนุมัติรับเข้า สร้างพนักงาน ${extra.code} และส่งอีเมลตั้ง PIN` }],
    ...extra,
  };
}

function temp(
  code: string, first: string, last: string, nick: string, n: number, terms: Term[], extra: Partial<Employee> = {},
): Employee {
  const t = terms[terms.length - 1];
  return {
    code, type: "temp", firstName: first, lastName: last, nickname: nick,
    phone: `08${String(20000000 + n * 6113).slice(0, 8)}`,
    email: `staff${n}@example.com`,
    siteId: t.siteId, positionId: t.positionId,
    shift: WEEKDAYS, terms, pinSet: true,
    history: terms.map((x, i) => ({ at: x.approvedAt, by: x.approvedBy, text: i === 0 ? `อนุมัติรับเข้า สร้างพนักงาน ${code}` : "อนุมัติขยายช่วงจ้าง" })),
    ...extra,
  };
}

function permanent(code: string, first: string, last: string, nick: string, n: number, siteId: string, positionId: string, extra: Partial<Employee> = {}): Employee {
  return {
    code, type: "permanent", firstName: first, lastName: last, nickname: nick,
    phone: `09${String(30000000 + n * 4871).slice(0, 8)}`,
    email: `staff${n}@example.com`,
    siteId, positionId, shift: { days: [1, 2, 3, 4, 5, 6], start: "10:00", end: "19:00" }, terms: [], pinSet: true, startDate: ago(200),
    history: [{ at: extra.startDate ?? ago(200), by: HR, text: `สร้างพนักงานประจำ ${code}` }],
    ...extra,
  };
}

export const EMPLOYEES: Employee[] = [
  fromApplicant("ap8", {
    code: "EMP-0142",
    shift: { days: [0, 1, 2, 3, 4], start: "10:00", end: "16:00" },
    terms: [{ ...term("siam", "cashier", -6, 23, 70, "ปกรณ์ มีสุข"), approvedAt: ago(8) }],
    leaves: [{ id: "lv1", type: "sick", start: inDays(1), end: inDays(1), note: "แจ้งทาง LINE ว่าเป็นไข้", by: "ปกรณ์ มีสุข", at: TODAY }],
  }),
  fromApplicant("ap9", {
    code: "EMP-0138",
    shift: { days: [0, 1, 2, 3, 4], start: "08:00", end: "14:00" },
    terms: [{ ...term("ari", "server", -9, 20, 62, "ปกรณ์ มีสุข"), approvedAt: ago(11) }],
    pinSet: false,
    pinSentAt: ago(11),
  }),
  temp("EMP-0131", "ศุภชัย", "แสงทอง", "ชัย", 1, [term("siam", "server", -25, 4, 65, "ปกรณ์ มีสุข")], {
    shift: { days: [4, 5, 6], start: "17:00", end: "23:00" },
  }),
  temp("EMP-0145", "กัญญา", "ใจเย็น", "แก้ว", 2, [term("thonglor", "host", 3, 32, 72, "อรุณี แก้วใส")], {
    pinSet: false,
    pinSentAt: ago(1),
  }),
  temp("EMP-0127", "ประเสริฐ", "บุญยืน", "เสริฐ", 3, [term("siam", "kitchen", -28, 1, 60, "ปกรณ์ มีสุข")], {
    shift: { days: [0, 1, 2, 3, 4, 5], start: "06:00", end: "12:00" },
    request: { kind: "extend", siteId: "siam", positionId: "kitchen", start: inDays(2), end: inDays(31), note: "สาขาขอให้อยู่ต่อช่วงปีใหม่", by: HR, at: ago(1) },
  }),
  temp("EMP-0119", "รัชนี", "พูลสวัสดิ์", "นี", 4, [term("ari", "cashier", -64, -35, 64, "ปกรณ์ มีสุข"), term("ari", "cashier", -34, -5, 66, "ปกรณ์ มีสุข")]),
  temp("EMP-0112", "สมพงษ์", "ทองมา", "พงษ์", 5, [term("thonglor", "kitchen", -50, -21, 64, "อรุณี แก้วใส")], {
    request: { kind: "rehire", siteId: "thonglor", positionId: "kitchen", start: inDays(4), end: inDays(33), by: HR, at: ago(2) },
  }),
  temp("EMP-0124", "ณัฐธิดา", "วงศ์ดี", "ฝน", 6, [term("siam", "host", -12, 17, 68, "ปกรณ์ มีสุข")], {
    hold: { kind: "suspended", reason: "ขาดงาน 3 วันติดกันโดยไม่แจ้ง", by: HR, at: ago(2) },
  }),
  temp("EMP-0108", "ธีรวัฒน์", "คงมั่น", "ธี", 7, [term("ari", "server", -40, 10, 62, "ปกรณ์ มีสุข")], {
    hold: { kind: "terminated", reason: "ทอนเงินไม่ครบซ้ำหลายครั้ง", by: HR, at: ago(15) },
    declined: undefined,
  }),
  permanent("EMP-0015", "สุนันทา", "มีชัย", "นันท์", 8, "siam", "cashier", {
    startDate: "2023-06-01",
    leaves: [
      { id: "lv1", type: "personal", start: "2026-03-17", end: "2026-03-17", note: "ทำบัตรประชาชน", by: HR, at: "2026-03-10" },
      { id: "lv2", type: "sick", start: "2026-09-08", end: "2026-09-09", note: "มีใบรับรองแพทย์", by: HR, at: "2026-09-10" },
      { id: "lv3", type: "vacation", start: "2026-10-12", end: "2026-10-14", by: HR, at: "2026-10-01" },
      { id: "lv4", type: "sick", start: ago(1), end: TODAY, note: "ไข้หวัด แจ้งหัวหน้าสาขาทางโทรศัพท์", by: HR, at: ago(1) },
      { id: "lv5", type: "vacation", start: inDays(2), end: inDays(2), note: "กลับต่างจังหวัด", by: HR, at: ago(5) },
    ],
  }),
  permanent("EMP-0021", "อำนาจ", "ศรีสวัสดิ์", "นาจ", 9, "thonglor", "kitchen", {
    pinSet: false,
    pinSentAt: TODAY,
    history: [{ at: TODAY, by: HR, text: "สร้างพนักงานประจำ EMP-0021 และส่งอีเมลตั้ง PIN" }],
  }),
  permanent("EMP-0018", "พรทิพย์", "แก้วกล้า", "ทิพย์", 10, "ari", "server", {
    hold: { kind: "suspended", reason: "ลาป่วยยาว รอใบรับรองแพทย์", by: HR, at: ago(6) },
  }),
];

/** HR sent an extension and the site manager turned it down. */
export const DECLINED: Employee = {
  ...EMPLOYEES[2],
  declined: { kind: "extend", reason: "ช่วงหลังปีใหม่ลูกค้าน้อย ไม่ต้องเพิ่มคน", by: "ปกรณ์ มีสุข", at: ago(1) },
};

const FIRST = ["ภานุ", "ศิริพร", "อรรถพล", "กมลวรรณ", "เอกชัย", "พิมพ์ชนก", "ชยพล", "นภัสสร", "วีระ", "ขวัญใจ"];
const LAST = ["ใจงาม", "มั่นคง", "สุขเจริญ", "ทองดี", "วงศ์ไทย"];
const SITE_IDS = ["siam", "ari", "thonglor"];
const POSITION_IDS = ["server", "cashier", "kitchen", "host"];

/** 62 employees, for paging and search. */
export const BUSY_EMPLOYEES: Employee[] = [
  ...EMPLOYEES,
  ...Array.from({ length: 50 }, (_, i) => {
    const code = `EMP-0${200 + i}`;
    const site = SITE_IDS[i % 3];
    const pos = POSITION_IDS[i % 4];
    return i % 6 === 0
      ? permanent(code, FIRST[i % 10], LAST[i % 5], "", 100 + i, site, pos, { nickname: undefined })
      : temp(code, FIRST[i % 10], LAST[i % 5], "", 100 + i, [term(site, pos, -(i % 20), 30 - (i % 25), 65, "ปกรณ์ มีสุข")], { nickname: undefined });
  }),
];
