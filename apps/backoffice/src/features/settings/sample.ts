import { addDays } from "../dashboard/thaiDate";
import { POSITIONS, RATES } from "../applicants/sample";
import { LEAVE_QUOTA } from "../employees/types";
import { MANY_SITES } from "../sites/sample";
import { TODAY } from "../sample-data";
import type { BackofficeUser, MasterPosition, SiteRate, UserCandidate } from "./types";

const ago = (d: number) => addDays(TODAY, -d);
const ADMIN = "ธนา ผู้ดูแล";

export const USERS: BackofficeUser[] = [
  { code: "EMP-0001", name: "ธนา ผู้ดูแล", email: "thana@example.com", role: "admin", passwordSet: true, lastLoginAt: TODAY, history: [{ at: "2025-01-10", by: "ระบบ", text: "สร้างบัญชีแอดมินแรก" }] },
  { code: "EMP-0004", name: "จิราพร วงศ์ใหญ่", email: "jiraporn@example.com", role: "admin", passwordSet: true, lastLoginAt: ago(6), history: [{ at: "2025-04-02", by: ADMIN, text: "เพิ่มบัญชี role แอดมินระบบ" }] },
  { code: "EMP-0002", name: "วรรณา ศรีสุข", email: "wanna@example.com", role: "hr", passwordSet: true, lastLoginAt: TODAY, history: [{ at: "2025-01-12", by: ADMIN, text: "เพิ่มบัญชี role HR" }] },
  { code: "EMP-0007", name: "สมศรี ใจดี", email: "somsri@example.com", role: "hr", passwordSet: false, inviteSentAt: ago(2), history: [{ at: ago(2), by: ADMIN, text: "เพิ่มบัญชี role HR ส่งอีเมลตั้งรหัสผ่าน" }] },
  { code: "EMP-0003", name: "ปกรณ์ มีสุข", email: "pakorn@example.com", role: "manager", passwordSet: true, lastLoginAt: TODAY, history: [{ at: "2025-03-01", by: ADMIN, text: "เพิ่มเข้าทีมผู้บริหารสาขาสยาม" }] },
  { code: "EMP-0005", name: "อรุณี แก้วใส", email: "arunee@example.com", role: "manager", passwordSet: true, lastLoginAt: ago(1), history: [{ at: "2025-05-20", by: ADMIN, text: "เพิ่มเข้าทีมผู้บริหารสาขาทองหล่อ" }] },
  { code: "EMP-0009", name: "มาลี ศรีทอง", email: "malee@example.com", role: "manager", passwordSet: true, lastLoginAt: ago(3), history: [{ at: ago(40), by: "วรรณา ศรีสุข", text: "เพิ่มเข้าทีมผู้บริหารสาขาสยาม" }] },
  {
    code: "EMP-0011", name: "ชัยวัฒน์ ทองดี", email: "chaiwat@example.com", role: "hr", passwordSet: true, lastLoginAt: "2026-08-30",
    disabled: { at: "2026-09-01", by: ADMIN },
    history: [{ at: "2025-02-01", by: ADMIN, text: "เพิ่มบัญชี role HR" }, { at: "2026-09-01", by: ADMIN, text: "ปิดบัญชี" }],
  },
];

/** Permanent employees without a login (R16-Q1). */
export const USER_CANDIDATES: UserCandidate[] = [
  { code: "EMP-0015", name: "สุนันทา มีชัย", email: "staff8@example.com" },
  { code: "EMP-0018", name: "พรทิพย์ แก้วกล้า", email: "staff10@example.com" },
  { code: "EMP-0021", name: "อำนาจ ศรีสวัสดิ์", email: "staff9@example.com" },
];

export const MASTER_POSITIONS: MasterPosition[] = [
  ...POSITIONS.map((p) => ({ ...p, history: [{ at: "2025-01-10", by: ADMIN, text: "เพิ่มตำแหน่ง" }] })),
  {
    id: "barista", name: "บาริสต้า", inactive: true,
    history: [{ at: "2025-01-10", by: ADMIN, text: "เพิ่มตำแหน่ง" }, { at: "2026-10-01", by: ADMIN, text: "ปิดใช้งาน" }],
  },
];

/** Rates from Master, with Thonglor's servers going up on 1 Jan and Ari's hosts not set yet. */
export const SITE_RATES: SiteRate[] = Object.entries(RATES).flatMap(([siteId, byPos]) =>
  Object.entries(byPos)
    .filter(([positionId]) => !(siteId === "ari" && positionId === "host"))
    .map(([positionId, rate]) => ({
      siteId, positionId,
      changes: [
        ...(siteId === "thonglor" && positionId === "server" ? [{ rate: 66, from: "2025-05-01", by: ADMIN, at: "2025-04-25" }] : []),
        { rate, from: siteId === "thonglor" && positionId === "server" ? "2026-06-01" : "2025-03-01", by: ADMIN, at: "2025-02-25" },
        ...(siteId === "thonglor" && positionId === "server" ? [{ rate: 72, from: "2027-01-01", by: ADMIN, at: ago(5) }] : []),
      ],
    })));

export const QUOTAS = { ...LEAVE_QUOTA };

/** 124 sites × 4 positions, every tenth not set. */
export const MANY_RATES: SiteRate[] = MANY_SITES.flatMap((s, i) =>
  POSITIONS.filter((_, j) => (i * 4 + j) % 10 !== 3).map((p, j) => ({
    siteId: s.id, positionId: p.id, changes: [{ rate: 60 + ((i + j) % 12), from: "2026-01-01", by: ADMIN, at: "2025-12-20" }],
  })));
export { MANY_SITES };
