import type { HistoryItem } from "../applicants/types";
import type { LeaveType } from "../employees/types";
import { thaiShortDate } from "../dashboard/thaiDate";
import type { Role } from "../shell/nav";

/** A backoffice login. Every account belongs to a permanent employee (R16-Q1, R12-Q6). */
export interface BackofficeUser {
  code: string;
  name: string;
  email: string;
  role: Role;
  /** Sent the set-password email; cleared once the password is set. */
  inviteSentAt?: string;
  passwordSet: boolean;
  lastLoginAt?: string;
  disabled?: { at: string; by: string };
  history: HistoryItem[];
}

/** A permanent employee who could get a login. */
export interface UserCandidate {
  code: string;
  name: string;
  email: string;
}

export interface MasterPosition {
  id: string;
  name: string;
  /** Hidden from new hires; people already in it keep it (R16-Q2). */
  inactive?: boolean;
  history: HistoryItem[];
}

/** One rate for a site and position from a day on (R16-Q3). */
export interface RateChange {
  rate: number;
  from: string;
  by: string;
  at: string;
}

export interface SiteRate {
  siteId: string;
  positionId: string;
  /** Oldest first. */
  changes: RateChange[];
}

export type Quotas = Record<LeaveType, number>;

/** Minimum days by the labour protection act (R10-Q6). An admin may give more, never less. [เสนอ] */
export const LEGAL_MIN: Quotas = { sick: 30, personal: 3, vacation: 6 };

export type UserStatus = "active" | "invited" | "disabled";
export const userStatus = (u: BackofficeUser): UserStatus => (u.disabled ? "disabled" : u.passwordSet ? "active" : "invited");
export const USER_STATUS: Record<UserStatus, { label: string; tone: string }> = {
  active: { label: "ใช้งาน", tone: "bg-green-100 text-green-800" },
  invited: { label: "รอตั้งรหัสผ่าน", tone: "bg-amber-100 text-amber-900" },
  disabled: { label: "ปิดบัญชี", tone: "bg-base-200 text-muted" },
};

/** Active admins: the last one can't be disabled or demoted. */
export const activeAdmins = (users: BackofficeUser[]) => users.filter((u) => u.role === "admin" && !u.disabled);

/** The rate in effect on a day, and the next one set ahead (R16-Q3). */
export function rateOn(r: SiteRate | undefined, date: string) {
  const changes = r?.changes ?? [];
  const current = [...changes].reverse().find((c) => c.from <= date);
  const next = changes.find((c) => c.from > date);
  return { current, next };
}

/** The rate for a site and position on a day, from Master. */
export const rateFor = (rates: SiteRate[], siteId: string, positionId: string, date: string) =>
  rateOn(rates.find((r) => r.siteId === siteId && r.positionId === positionId), date);

/** Positions to offer in a hiring form: active ones, plus the one already picked. */
export const offeredPositions = <T extends { id: string; inactive?: boolean }>(positions: T[], picked?: string) =>
  positions.filter((p) => !p.inactive || p.id === picked);

export const NAME_MAX = 40;

export function positionError(name: string, positions: MasterPosition[], selfId?: string) {
  const n = name.trim();
  if (!n) return "กรอกชื่อตำแหน่ง";
  if (n.length > NAME_MAX) return `ไม่เกิน ${NAME_MAX} ตัวอักษร`;
  if (positions.some((p) => p.id !== selfId && p.name.trim() === n)) return "มีตำแหน่งชื่อนี้แล้ว";
  return "";
}

export const RATE_MAX = 1000;

export function rateErrors(d: { rate: string; from: string }, today: string) {
  const n = Number(d.rate);
  return {
    rate: d.rate.trim() === "" ? "กรอกค่าแรงต่อชั่วโมง"
      : !/^\d+(\.\d{1,2})?$/.test(d.rate.trim()) || n <= 0 ? "กรอกตัวเลขมากกว่า 0 ทศนิยมไม่เกิน 2 ตำแหน่ง"
        : n > RATE_MAX ? `ไม่เกิน ${RATE_MAX} บาท` : "",
    from: !d.from ? "เลือกวันที่มีผล" : d.from < today ? "ย้อนหลังไม่ได้ เลือกวันนี้หรือหลังจากนี้" : "",
  };
}

export function quotaErrors(q: Record<LeaveType, string>) {
  const out = {} as Record<LeaveType, string>;
  for (const t of Object.keys(LEGAL_MIN) as LeaveType[]) {
    const v = q[t].trim();
    const n = Number(v);
    out[t] = v === "" || !/^\d+$/.test(v) ? "กรอกจำนวนวันเป็นเลขเต็ม"
      : n < LEGAL_MIN[t] ? `ไม่น้อยกว่า ${LEGAL_MIN[t]} วันตามกฎหมาย`
        : n > 365 ? "ไม่เกิน 365 วัน" : "";
  }
  return out;
}

/** "2 ธ.ค.", with the Buddhist year when it isn't this year: "25 ก.พ. 2568". */
export const dateLabel = (iso: string, today: string) =>
  iso.slice(0, 4) === today.slice(0, 4) ? thaiShortDate(iso) : `${thaiShortDate(iso)} ${Number(iso.slice(0, 4)) + 543}`;
