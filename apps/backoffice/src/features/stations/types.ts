import { addDays } from "../dashboard/thaiDate";
import { weekday, type Shift } from "../employees/types";

/**
 * A Station computer at a site (stations.md). It starts as a setup code and becomes a device
 * once the code is entered at /station/setup. Times are local "YYYY-MM-DDTHH:mm".
 */
export interface Station {
  id: string;
  siteId: string;
  /** Set when the code is made (R13-Q2), e.g. "หน้าร้าน". */
  name: string;
  createdAt: string;
  createdBy: string;
  /** Until registered: when the setup code stops working (24 hours, timeclock/auth.md). */
  codeExpiresAt?: string;
  registeredAt?: string;
  /** Last signal from the /station page. */
  lastSeenAt?: string;
  revoked?: { at: string; by: string };
}

export type StationStatus = "online" | "offline" | "pending" | "expired" | "revoked";

export const STATION_STATUS: Record<StationStatus, { label: string; tone: string }> = {
  online: { label: "ออนไลน์", tone: "bg-green-100 text-green-800" },
  offline: { label: "ออฟไลน์", tone: "bg-red-100 text-red-800" },
  pending: { label: "รอลงทะเบียน", tone: "bg-blue-100 text-blue-800" },
  expired: { label: "รหัสหมดอายุ", tone: "bg-base-200 text-muted" },
  revoked: { label: "ยกเลิกแล้ว", tone: "bg-base-200 text-muted" },
};

/** No signal for longer than this counts as offline (R13-Q1). */
export const OFFLINE_AFTER_MIN = 5;
/** A setup code works for this long, once (timeclock/auth.md). */
export const CODE_HOURS = 24;
export const NAME_MAX = 40;

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const stamp = (at: string) => Date.parse(`${at}:00Z`);
export const minutesBetween = (from: string, to: string) => Math.floor((stamp(to) - stamp(from)) / 60000);

export const addHours = (at: string, hours: number) => new Date(stamp(at) + hours * 3600000).toISOString().slice(0, 16);

export function stationStatus(s: Station, now: string): StationStatus {
  if (s.revoked) return "revoked";
  if (!s.registeredAt) return s.codeExpiresAt && s.codeExpiresAt > now ? "pending" : "expired";
  return s.lastSeenAt && minutesBetween(s.lastSeenAt, now) <= OFFLINE_AFTER_MIN ? "online" : "offline";
}

/** Whether the site is open at this moment, counting hours that run past midnight (team inference, R13). */
export function openAt(hours: Shift, now: string) {
  const date = now.slice(0, 10);
  const t = minutes(now.slice(11, 16));
  const start = minutes(hours.start);
  const end = minutes(hours.end);
  if (end > start) return hours.days.includes(weekday(date)) && t >= start && t < end;
  // Overnight: the evening part belongs to today, the early-morning part to yesterday.
  return (hours.days.includes(weekday(date)) && t >= start) || (hours.days.includes(weekday(addDays(date, -1))) && t < end);
}

/** "เมื่อกี้", "12 นาทีที่แล้ว", "3 ชม. ที่แล้ว", or a date for anything older than a day. */
export function agoLabel(at: string, now: string, dateLabel: (iso: string) => string) {
  const m = minutesBetween(at, now);
  if (m < 1) return "เมื่อกี้";
  if (m < 60) return `${m} นาทีที่แล้ว`;
  if (m < 24 * 60) return `${Math.floor(m / 60)} ชม. ที่แล้ว`;
  return `${dateLabel(at.slice(0, 10))} ${at.slice(11, 16)}`;
}

/** Code shown as XXXX-XXXX (timeclock/auth.md). Letters that look alike (0/O, 1/I) are left out. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeCode(random: () => number = Math.random) {
  const c = Array.from({ length: 8 }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join("");
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}

/** Problems with a new or renamed station; empty strings when it can be saved. */
export function stationErrors(d: { siteId: string; name: string }, others: Station[]) {
  const name = d.name.trim();
  const out = { site: "", name: "" };
  if (!d.siteId) out.site = "เลือกสาขา";
  if (!name) out.name = "ตั้งชื่อเครื่อง";
  else if (name.length > NAME_MAX) out.name = `ไม่เกิน ${NAME_MAX} ตัวอักษร`;
  else if (others.some((s) => !s.revoked && s.siteId === d.siteId && s.name.trim() === name)) out.name = "สาขานี้มีเครื่องชื่อนี้แล้ว";
  return out;
}
