import type { Role } from "../shell/nav";

/** See docs/requirements/backoffice/offsite-approvals.md */
export type OffsiteStatus = "pending" | "approved" | "rejected";

export const OFFSITE_STATUS: Record<OffsiteStatus, { label: string; tone: string }> = {
  pending: { label: "รออนุมัติ", tone: "bg-amber-100 text-amber-900" },
  approved: { label: "อนุมัติ", tone: "bg-green-100 text-green-900" },
  rejected: { label: "ไม่อนุมัติ", tone: "bg-stone-200 text-stone-800" },
};

export const ACTION_LABEL = { in: "เข้างาน", out: "ออกงาน" } as const;

export interface OffsiteRequest {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  nickname?: string;
  siteId: string;
  action: "in" | "out";
  /** ISO date and "HH:MM" the employee sent it. */
  date: string;
  time: string;
  /** The employee's shift that day, to show early or late. */
  shift?: { start: string; end: string };
  /** Missing when the employee did not allow location (clock-in-out.md). */
  location?: { lat: number; lng: number; accuracy: number };
  reason: string;
  status: OffsiteStatus;
  decision?: { by: string; at: string; note?: string };
  /** Set when the request is a site manager's own: they may not decide it (R1-Q6). */
  requesterUser?: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}

/** Metres between two points (haversine). */
export function distance(a: LatLng, b: LatLng) {
  const r = 6_371_000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

/** "850 ม." or "2.4 กม." */
export const distanceLabel = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} ม.` : `${(m / 1000).toFixed(1)} กม.`);

export const mapsUrl = (l: LatLng) => `https://www.google.com/maps?q=${l.lat},${l.lng}`;

const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** How the time compares with the shift, e.g. "ช้ากว่ากะ 12 นาที". */
export function shiftNote(r: OffsiteRequest) {
  if (!r.shift) return "ไม่มีกะวันนี้";
  const diff = r.action === "in" ? minutes(r.time) - minutes(r.shift.start) : minutes(r.shift.end) - minutes(r.time);
  if (diff <= 0) return `กะ ${r.shift.start}–${r.shift.end}`;
  return r.action === "in" ? `ช้ากว่ากะ ${diff} นาที` : `ออกก่อนกะ ${diff} นาที`;
}

/** HR and admins decide any site; a site manager their own sites, except their own requests (R1-Q6, R6-Q1). */
export function canDecide(role: Role, userName: string, siteIds: string[], r: OffsiteRequest) {
  if (r.requesterUser === userName) return false;
  return role !== "manager" || siteIds.includes(r.siteId);
}
