"use client";

import { ApiError, get, post } from "../api/client";
import { hhmm, thaiDate } from "../demo/time";
import type { HistoryDay } from "./HistoryScreen";
import type { OffsiteResult } from "./OffsiteScreen";
import type { ClockStatus } from "./HomeScreen";
import type { ScanResult } from "./ScanResultScreen";

// The employee's clock on the phone: /api/timeclock/clock/ (timeclock/clock-in-out.md).

const BASE = "/api/timeclock/clock/";

/** "8.1 ชม." */
export const hoursText = (minutes: number) => `${(minutes / 60).toFixed(1)} ชม.`;

const SHORT_DAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const SHORT_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** "พฤ. 4 ธ.ค." from "2026-12-04". */
export function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${SHORT_DAYS[day]} ${d} ${SHORT_MONTHS[m - 1]}`;
}

interface Totals { week_minutes: number; month_minutes: number }
const totalsText = (t: Totals) => ({ week: hoursText(t.week_minutes), month: hoursText(t.month_minutes) });

interface ApiNow {
  status: ClockStatus;
  shift: { site_name: string; start: string; end: string } | null;
  can_clock_in_without_shift: boolean;
  clock_in: { at: string; site_name: string } | null;
  break: { started_at: string } | null;
  totals: Totals;
  sites: { id: string; name: string }[];
}

export interface ClockNow {
  status: ClockStatus;
  shift: { siteName: string; start: string; end: string } | null;
  canClockInWithoutShift: boolean;
  /** Epoch ms. */
  clockIn?: { at: number; siteName: string };
  breakAt?: number;
  totals: { week: string; month: string };
  /** Where an offsite request can go. */
  sites: { id: string; name: string }[];
}

function fromNow(r: ApiNow): ClockNow {
  return {
    status: r.status,
    shift: r.shift && { siteName: r.shift.site_name, start: r.shift.start, end: r.shift.end },
    canClockInWithoutShift: r.can_clock_in_without_shift,
    clockIn: r.clock_in ? { at: Date.parse(r.clock_in.at), siteName: r.clock_in.site_name } : undefined,
    breakAt: r.break ? Date.parse(r.break.started_at) : undefined,
    totals: totalsText(r.totals),
    sites: r.sites,
  };
}

export const loadNow = async () => fromNow(await get<ApiNow>(BASE));

/** Starts or ends a break from the phone; resolves with the clock as it is now. */
export const takeBreak = async (start: boolean) => fromNow(await post<ApiNow>(`${BASE}break/${start ? "start" : "end"}/`));

type ApiScan =
  | { kind: "success"; action: "clock_in"; at: string; site_name: string; shift: string | null; late_minutes: number | null; no_shift: boolean }
  | { kind: "success"; action: "clock_out"; at: string; site_name: string; worked_minutes: number }
  | { kind: "site_switch"; at: string; site_name: string; closed_site_name: string; closed_worked_minutes: number }
  | { kind: "duplicate"; action: "clock_in" | "clock_out"; at: string; site_name: string };

/** Sends the token read from the station QR; resolves with what to show, never rejects. */
export async function scanQr(token: string): Promise<ScanResult> {
  try {
    const r = await post<ApiScan>(`${BASE}scan/`, { token });
    const at = new Date(r.at);
    const when = { time: hhmm(at), date: thaiDate(at), siteName: r.site_name };
    switch (r.kind) {
      case "duplicate":
        return { kind: "duplicate", action: r.action, time: when.time, siteName: r.site_name };
      case "site_switch":
        return { kind: "site_switch", ...when, closedSiteName: r.closed_site_name, closedWorked: hoursText(r.closed_worked_minutes) };
      default:
        return r.action === "clock_in"
          ? { kind: "success", action: "clock_in", ...when, shift: r.shift ?? undefined, lateMinutes: r.late_minutes ?? undefined, noShift: r.no_shift }
          : { kind: "success", action: "clock_out", ...when, worked: hoursText(r.worked_minutes) };
    }
  } catch (e) {
    if (!(e instanceof ApiError) || e.status === 0) return { kind: "network" };
    if (e.code === "qr_expired") return { kind: "qr_expired" };
    if (e.code === "station_revoked") return { kind: "station_revoked" };
    if (e.code === "no_shift") return { kind: "outside_hours" };
    return { kind: "refused", detail: e.message };
  }
}

interface ApiHistory {
  months: { value: string; label: string }[];
  month: string;
  days: {
    date: string;
    status: HistoryDay["status"];
    segments: { site_name: string; in: string; out: string | null; late: boolean; offsite: boolean }[];
    break_minutes: number;
    worked_minutes: number | null;
    note: string;
  }[];
  totals: Totals;
}

export interface ClockHistory {
  months: { value: string; label: string }[];
  month: string;
  days: HistoryDay[];
  totals: { week: string; month: string };
}

/** One month, newest day first; this month when left out. */
export async function loadHistory(month?: string): Promise<ClockHistory> {
  const r = await get<ApiHistory>(`${BASE}history/`, month ? { month } : undefined);
  return {
    months: r.months,
    month: r.month,
    totals: totalsText(r.totals),
    days: r.days.map((d) => ({
      id: d.date,
      date: shortDate(d.date),
      status: d.status,
      segments: d.segments.map((s) => ({ siteName: s.site_name, in: s.in, out: s.out, late: s.late || undefined, offsite: s.offsite || undefined })),
      breakMinutes: d.break_minutes || undefined,
      hours: d.worked_minutes == null ? undefined : hoursText(d.worked_minutes),
      note: d.note || undefined,
    })),
  };
}

export interface OffsiteValues {
  action: "clock_in" | "clock_out";
  siteId: string;
  reason: string;
  location?: { lat: number; lng: number; accuracy: number };
}

/** Sends an offsite request; resolves with what to show, never rejects. */
export async function sendOffsite(v: OffsiteValues): Promise<OffsiteResult> {
  try {
    const r = await post<{ request_no: string }>(`${BASE}offsite/`, {
      site: v.siteId, action: v.action, reason: v.reason,
      lat: v.location?.lat ?? null, lng: v.location?.lng ?? null, accuracy: v.location?.accuracy ?? null,
    });
    return { kind: "success", requestNo: r.request_no };
  } catch (e) {
    if (!(e instanceof ApiError) || e.status === 0) return { kind: "network" };
    if (e.code === "no_shift") return { kind: "outside_hours" };
    if (e.code === "already_pending") return { kind: "already_pending" };
    const first = Object.values(e.body).find(Array.isArray) as string[] | undefined;
    return { kind: "refused", detail: first?.[0] ?? e.message };
  }
}
