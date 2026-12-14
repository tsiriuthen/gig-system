import { addDays } from "../dashboard/thaiDate";
import { TODAY } from "../sample-data";
import type { Applicant, ApplicantStatus, Position } from "./types";

export const POSITIONS: Position[] = [
  { id: "server", name: "พนักงานเสิร์ฟ" },
  { id: "cashier", name: "แคชเชียร์" },
  { id: "kitchen", name: "ผู้ช่วยครัว" },
  { id: "host", name: "พนักงานต้อนรับ" },
];

/** Hourly wage by site and position, set by an admin in Master (intake R1-Q1, R2-Q1). */
export const RATES: Record<string, Record<string, number>> = {
  siam: { server: 65, cashier: 70, kitchen: 62, host: 68 },
  ari: { server: 62, cashier: 66, kitchen: 60, host: 64 },
  thonglor: { server: 70, cashier: 75, kitchen: 66, host: 72 },
};

/** Who approves for each site, for "waiting for X". */
export const SITE_MANAGERS: Record<string, string> = {
  siam: "ปกรณ์ มีสุข",
  ari: "ปกรณ์ มีสุข",
  thonglor: "อรุณี แก้วใส",
};

const ago = (days: number) => addDays(TODAY, -days);

/** A checksum-valid Thai national ID for sample applicant n. */
function sampleId(n: number) {
  const first12 = `11037${String(1000000 + n * 4513).slice(0, 7)}`;
  const sum = [...first12].reduce((s, d, i) => s + Number(d) * (13 - i), 0);
  return first12 + ((11 - (sum % 11)) % 10);
}

const base = {
  race: "ไทย",
  nationality: "ไทย",
  religion: "พุทธ",
  hasVehicle: false,
  days: [0, 1, 2, 3, 4],
  times: ["morning", "afternoon"],
};

function a(
  n: number, first: string, last: string, nick: string, status: ApplicantStatus, appliedDaysAgo: number, sinceDaysAgo: number,
  extra: Partial<Applicant> = {},
): Applicant {
  const no = `RC-2569-${String(100 + n).padStart(5, "0")}`;
  return {
    ...base,
    id: `ap${n}`,
    no,
    firstName: first,
    lastName: last,
    nickname: nick,
    phone: `08${String(10000000 + n * 7319).slice(0, 8)}`,
    email: `applicant${n}@example.com`,
    birthDate: `${1990 + (n % 12)}-0${1 + (n % 9)}-1${n % 9}`,
    idCard: sampleId(n),
    address: { line1: `${10 + n}/3 ซอยพหลโยธิน ${n}`, subdistrict: "สามเสนใน", district: "พญาไท", province: "กรุงเทพมหานคร", zip: "10400" },
    preferredSites: ["siam"],
    appliedAt: ago(appliedDaysAgo),
    status,
    since: ago(sinceDaysAgo),
    history: [{ at: ago(appliedDaysAgo), by: "ผู้สมัคร", text: "ส่งใบสมัครจาก Recruit" }],
    ...extra,
  };
}

const sent = (siteId: string, positionId: string, startIn: number, note?: string) => ({
  employment: { siteId, start: addDays(TODAY, startIn), end: addDays(TODAY, startIn + 29), positionId, note },
});

export const APPLICANTS: Applicant[] = [
  a(1, "มาลี", "สายทอง", "ลี", "reviewing", 3, 3, {
    preferredSites: ["siam", "ari"],
    days: [4, 5, 6],
    times: ["afternoon", "evening"],
    experience: "เคยเป็นพนักงานเสิร์ฟร้านกาแฟ 1 ปี",
  }),
  a(2, "สมชาย", "ใจดี", "ชาย", "reviewing", 2, 2, {
    hasVehicle: true,
    vehicle: "รถจักรยานยนต์",
    preferredSites: ["siam"],
    experience: "แคชเชียร์ร้านสะดวกซื้อ 2 ปี ใช้ระบบ POS ได้",
  }),
  a(3, "ธนพล", "ศรีวงศ์", "ต้น", "reviewing", 5, 1, {
    preferredSites: ["thonglor", "siam"],
    ...sent("thonglor", "kitchen", 7),
    returned: { by: "อรุณี แก้วใส", reason: "สาขาทองหล่อรับผู้ช่วยครัวครบแล้ว ลองสาขาอื่น", at: ago(1) },
    history: [
      { at: ago(5), by: "ผู้สมัคร", text: "ส่งใบสมัครจาก Recruit" },
      { at: ago(3), by: "วรรณา ศรีสุข", text: "ส่งให้สาขาทองหล่อ ตำแหน่งผู้ช่วยครัว" },
      { at: ago(1), by: "อรุณี แก้วใส", text: "ไม่อนุมัติ: สาขาทองหล่อรับผู้ช่วยครัวครบแล้ว ลองสาขาอื่น" },
    ],
  }),
  a(4, "สุดา", "พรหมมา", "ดา", "reviewing", 0, 0, { preferredSites: ["ari"], times: ["morning"], religion: "คริสต์" }),
  a(5, "ณัฐวุฒิ", "แก้วมณี", "นัท", "awaiting_approval", 4, 2, {
    preferredSites: ["siam"],
    hasVehicle: true,
    vehicle: "รถยนต์",
    ...sent("siam", "server", 5, "ขอเริ่มหลังสอบปลายภาค"),
    history: [
      { at: ago(4), by: "ผู้สมัคร", text: "ส่งใบสมัครจาก Recruit" },
      { at: ago(2), by: "วรรณา ศรีสุข", text: "ส่งให้สาขาสยาม ตำแหน่งพนักงานเสิร์ฟ" },
    ],
  }),
  a(6, "ปิยะนุช", "บุญมา", "นุช", "awaiting_approval", 3, 1, {
    preferredSites: ["ari", "siam"],
    ...sent("ari", "cashier", 3),
    history: [
      { at: ago(3), by: "ผู้สมัคร", text: "ส่งใบสมัครจาก Recruit" },
      { at: ago(1), by: "วรรณา ศรีสุข", text: "ส่งให้สาขาอารีย์ ตำแหน่งแคชเชียร์" },
    ],
  }),
  a(7, "กิตติ", "ทองคำ", "กิต", "awaiting_approval", 6, 4, {
    preferredSites: ["thonglor"],
    ...sent("thonglor", "host", 2),
    history: [
      { at: ago(6), by: "ผู้สมัคร", text: "ส่งใบสมัครจาก Recruit" },
      { at: ago(4), by: "วรรณา ศรีสุข", text: "ส่งให้สาขาทองหล่อ ตำแหน่งพนักงานต้อนรับ" },
    ],
  }),
  a(8, "วิภา", "รัตนชัย", "วิ", "hired", 12, 8, {
    preferredSites: ["siam"],
    ...sent("siam", "cashier", -6),
    employeeCode: "EMP-0142",
    history: [
      { at: ago(12), by: "ผู้สมัคร", text: "ส่งใบสมัครจาก Recruit" },
      { at: ago(10), by: "วรรณา ศรีสุข", text: "ส่งให้สาขาสยาม ตำแหน่งแคชเชียร์" },
      { at: ago(8), by: "ปกรณ์ มีสุข", text: "อนุมัติ สร้างพนักงาน EMP-0142 และส่งอีเมลตั้ง PIN" },
    ],
  }),
  a(9, "อนุชา", "ดวงดี", "นุ", "hired", 15, 11, {
    preferredSites: ["ari"],
    ...sent("ari", "server", -9),
    employeeCode: "EMP-0138",
    history: [
      { at: ago(15), by: "ผู้สมัคร", text: "ส่งใบสมัครจาก Recruit" },
      { at: ago(13), by: "วรรณา ศรีสุข", text: "ส่งให้สาขาอารีย์ ตำแหน่งพนักงานเสิร์ฟ" },
      { at: ago(11), by: "ปกรณ์ มีสุข", text: "อนุมัติ สร้างพนักงาน EMP-0138 และส่งอีเมลตั้ง PIN" },
    ],
  }),
  a(10, "จิราพร", "สมใจ", "จิ", "rejected", 9, 7, {
    preferredSites: ["thonglor"],
    rejectReason: "ช่วงเวลาที่สะดวกไม่ตรงกับกะที่เปิดรับ",
    history: [
      { at: ago(9), by: "ผู้สมัคร", text: "ส่งใบสมัครจาก Recruit" },
      { at: ago(7), by: "วรรณา ศรีสุข", text: "ไม่รับ: ช่วงเวลาที่สะดวกไม่ตรงกับกะที่เปิดรับ" },
    ],
  }),
];

const FIRST = ["ภานุ", "ศิริพร", "อรรถพล", "กมลวรรณ", "เอกชัย", "พิมพ์ชนก", "ชยพล", "นภัสสร", "วีระ", "ขวัญใจ"];
const LAST = ["ใจงาม", "มั่นคง", "สุขเจริญ", "ทองดี", "วงศ์ไทย"];

/** 60 applications, for paging and search. */
export const BUSY_APPLICANTS: Applicant[] = [
  ...APPLICANTS,
  ...Array.from({ length: 50 }, (_, i) =>
    a(20 + i, FIRST[i % FIRST.length], LAST[i % LAST.length], "", i % 5 === 0 ? "awaiting_approval" : "reviewing", (i % 14) + 1, i % 14, {
      nickname: undefined,
      preferredSites: [["siam"], ["ari"], ["thonglor"], ["siam", "thonglor"]][i % 4],
      ...(i % 5 === 0 ? sent(["siam", "ari", "thonglor"][i % 3], "server", 7) : {}),
    }),
  ),
];
