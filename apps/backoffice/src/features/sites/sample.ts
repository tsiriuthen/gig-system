import { addDays } from "../dashboard/thaiDate";
import { TODAY } from "../sample-data";
import { SITE_LOCATIONS } from "../offsite/sample";
import { LATE_THRESHOLDS } from "../time-entries/sample";
import { STATIONS, stationCounts } from "../stations/sample";
import type { ManagerCandidate, SiteInfo } from "./types";

const ago = (d: number) => addDays(TODAY, -d);
const ADMIN = "ธนา ผู้ดูแล";
const HR = "วรรณา ศรีสุข";

/** Permanent employees who can manage a site (R12-Q6). */
export const MANAGER_CANDIDATES: ManagerCandidate[] = [
  { code: "EMP-0003", name: "ปกรณ์ มีสุข", email: "pakorn@example.com", hasAccount: true },
  { code: "EMP-0005", name: "อรุณี แก้วใส", email: "arunee@example.com", hasAccount: true },
  { code: "EMP-0009", name: "มาลี ศรีทอง", email: "malee@example.com", hasAccount: true },
  { code: "EMP-0015", name: "สุนันทา มีชัย", email: "staff8@example.com", hasAccount: false },
  { code: "EMP-0018", name: "พรทิพย์ แก้วกล้า", email: "staff10@example.com", hasAccount: false },
  { code: "EMP-0021", name: "อำนาจ ศรีสวัสดิ์", email: "staff9@example.com", hasAccount: false },
];

export const SITE_INFOS: SiteInfo[] = [
  {
    id: "siam", name: "สาขาสยาม", address: "ชั้น 2 สยามสแควร์วัน ถ.พระราม 1 ปทุมวัน กรุงเทพฯ",
    location: SITE_LOCATIONS.siam, hours: { days: [0, 1, 2, 3, 4, 5, 6], start: "10:00", end: "22:00" },
    lateThreshold: LATE_THRESHOLDS.siam, managers: ["EMP-0003", "EMP-0009"],
    history: [
      { at: "2025-03-01", by: ADMIN, text: "เพิ่มสาขา" },
      { at: ago(40), by: HR, text: "เพิ่มมาลี ศรีทองเข้าทีมผู้บริหาร" },
    ],
  },
  {
    id: "ari", name: "สาขาอารีย์", address: "ซ.อารีย์ 1 ถ.พหลโยธิน พญาไท กรุงเทพฯ",
    location: SITE_LOCATIONS.ari, hours: { days: [0, 1, 2, 3, 4, 5], start: "08:00", end: "20:00" },
    lateThreshold: LATE_THRESHOLDS.ari, managers: ["EMP-0003"],
    history: [
      { at: "2025-06-15", by: ADMIN, text: "เพิ่มสาขา" },
      { at: ago(20), by: HR, text: "แก้เกณฑ์สายเป็น 10 นาที" },
    ],
  },
  {
    id: "thonglor", name: "สาขาทองหล่อ", address: "ซ.ทองหล่อ 10 ถ.สุขุมวิท 55 วัฒนา กรุงเทพฯ",
    location: SITE_LOCATIONS.thonglor, hours: { days: [1, 2, 3, 4, 5, 6], start: "11:00", end: "02:00" },
    lateThreshold: LATE_THRESHOLDS.thonglor, managers: ["EMP-0005"],
    history: [{ at: "2025-09-01", by: ADMIN, text: "เพิ่มสาขา" }],
  },
  {
    id: "bangna", name: "สาขาบางนา", address: "เมกาบางนา ถ.บางนา-ตราด บางพลี สมุทรปราการ",
    location: { lat: 13.6466, lng: 100.6806 }, hours: { days: [0, 1, 2, 3, 4, 5, 6], start: "10:00", end: "21:00" },
    lateThreshold: 15, managers: [],
    closed: { at: "2026-11-01", by: HR },
    history: [
      { at: "2025-01-10", by: ADMIN, text: "เพิ่มสาขา" },
      { at: "2026-10-31", by: HR, text: "เอาอรุณี แก้วใสออกจากทีมผู้บริหาร" },
      { at: "2026-11-01", by: HR, text: "ปิดสาขา ยกเลิกเครื่อง Station ทั้งหมด" },
    ],
  },
];

/** Registered Station devices per site. */
export const STATION_COUNTS: Record<string, number> = stationCounts(STATIONS);

const AREAS = ["บางรัก", "สาทร", "สีลม", "พระราม 9", "รัชดา", "ลาดพร้าว", "บางแค", "บางกะปิ", "มีนบุรี", "รังสิต", "นนทบุรี", "ปากเกร็ด", "แจ้งวัฒนะ", "บางใหญ่", "ศรีนครินทร์", "เชียงใหม่", "ขอนแก่น", "ภูเก็ต", "หาดใหญ่", "พัทยา"];

/** 124 sites, for search and a long list. */
export const MANY_SITES: SiteInfo[] = [
  ...SITE_INFOS,
  ...Array.from({ length: 120 }, (_, i): SiteInfo => {
    const area = AREAS[i % AREAS.length];
    const n = Math.floor(i / AREAS.length) + 1;
    return {
      id: `s${i + 10}`,
      name: `สาขา${area}${n > 1 ? ` ${n}` : ""}`,
      address: `${area} สาขาที่ ${n}`,
      location: { lat: 13.7 + (i % 17) * 0.01, lng: 100.5 + (i % 13) * 0.01 },
      hours: { days: [0, 1, 2, 3, 4, 5, 6], start: "10:00", end: "22:00" },
      lateThreshold: 15,
      managers: i % 9 === 0 ? [] : ["EMP-0003"],
      closed: i % 15 === 7 ? { at: "2026-09-01", by: HR } : undefined,
      history: [{ at: "2026-01-05", by: ADMIN, text: "เพิ่มสาขา" }],
    };
  }),
];
