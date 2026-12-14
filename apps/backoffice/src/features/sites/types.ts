import type { HistoryItem } from "../applicants/types";
import type { LatLng } from "../offsite/types";
import { statusOf, type Employee, type Shift } from "../employees/types";

/** A site and what other modules read from it (sites.md). */
export interface SiteInfo {
  id: string;
  name: string;
  address?: string;
  location?: LatLng;
  /** Opening days and hours, shown only (R12-Q1). Same shape as a shift. */
  hours: Shift;
  /** Minutes late before a clock-in counts as late (R7-Q2). */
  lateThreshold: number;
  /** Employee codes of the site's managers (R12-Q2). */
  managers: string[];
  closed?: { at: string; by: string };
  history: HistoryItem[];
}

/** A permanent employee who can join a site's team (R12-Q6). */
export interface ManagerCandidate {
  code: string;
  name: string;
  email: string;
  /** Already has a backoffice login. */
  hasAccount: boolean;
}

export type SiteDraft = Pick<SiteInfo, "name" | "address" | "hours" | "lateThreshold"> & { locationText: string };

export const DEFAULT_LATE = 15;

const inRange = (l: LatLng) => Math.abs(l.lat) <= 90 && Math.abs(l.lng) <= 180;
const pair = (a: string, b: string): LatLng => ({ lat: Number(a), lng: Number(b) });
const NUM = "(-?\\d{1,3}(?:\\.\\d+)?)";

/**
 * Coordinates from a Google Maps link or typed "lat, lng" (R12-Q5).
 * Understands the place pin (!3d…!4d…), the map centre (@lat,lng), ?q= / ?ll= / ?query=, and plain text.
 */
export function parseLocation(text: string): LatLng | undefined {
  const t = text.trim();
  if (!t) return undefined;
  const patterns = [
    new RegExp(`!3d${NUM}!4d${NUM}`),
    new RegExp(`[?&](?:q|ll|query|destination)=${NUM},\\s*${NUM}`),
    new RegExp(`@${NUM},${NUM}`),
    new RegExp(`^${NUM}\\s*,\\s*${NUM}$`),
  ];
  for (const p of patterns) {
    const m = decodeURIComponent(t).match(p);
    if (m) {
      const l = pair(m[1], m[2]);
      return inRange(l) ? l : undefined;
    }
  }
  return undefined;
}

export const locationText = (l?: LatLng) => (l ? `${l.lat}, ${l.lng}` : "");

export const isShortLink = (text: string) => /maps\.app\.goo\.gl|goo\.gl\/maps/.test(text);

/** Problems with the form; empty strings when it can be saved. */
export function siteErrors(d: SiteDraft, others: SiteInfo[]) {
  const name = d.name.trim();
  const out = { name: "", location: "", days: "", time: "", late: "" };
  if (!name) out.name = "ใส่ชื่อสาขา";
  else if (others.some((s) => s.name.trim() === name)) out.name = "มีสาขาชื่อนี้แล้ว";
  if (!d.locationText.trim()) out.location = "วางลิงก์ Google Maps หรือพิมพ์พิกัด";
  else if (!parseLocation(d.locationText)) {
    out.location = isShortLink(d.locationText)
      ? "ลิงก์ย่ออ่านพิกัดไม่ได้ เปิดลิงก์ใน Google Maps แล้วคัดลอกพิกัดมาวาง"
      : "อ่านพิกัดไม่ได้ ใช้ลิงก์จาก Google Maps หรือพิมพ์เช่น 13.7456, 100.5340";
  }
  if (d.hours.days.length === 0) out.days = "เลือกวันเปิดอย่างน้อย 1 วัน";
  if (d.hours.start === d.hours.end) out.time = "เวลาเปิดและเวลาปิดต้องไม่ตรงกัน";
  if (!Number.isInteger(d.lateThreshold) || d.lateThreshold < 0 || d.lateThreshold > 60) out.late = "ใส่ 0–60 นาที";
  return out;
}

export const hasErrors = (e: Record<string, string>) => Object.values(e).some(Boolean);

/** Staff who keep a site open: working, about to start, or suspended (R12-Q3). */
export const activeStaff = (siteId: string, employees: Employee[], today: string) =>
  employees.filter((e) => e.siteId === siteId && ["active", "upcoming", "suspended"].includes(statusOf(e, today)));
