import { ApiError, get, post } from "../api/client";
import type { EntryAction } from "./actions";
import type { Method, TimeEntry } from "./types";

const BASE = "/api/backoffice/time-entries/";

export interface ApiEntry {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  nickname: string;
  employee_type: TimeEntry["employeeType"];
  site_id: string;
  date: string;
  shift: { start: string; end: string } | null;
  in: string;
  in_method: Method;
  out: string | null;
  out_method: Method | null;
  breaks: { start: string; end: string }[];
  original: { in: string; out: string | null } | null;
  status: TimeEntry["status"];
  pending: "offsite" | "no_shift" | null;
  site_switch: boolean;
  rejected_note: string;
  own: boolean;
  history: { at: string; by: string; text: string; reason: string }[];
}

/** `userName` marks the user's own entries, which canDecide() refuses (R1-Q6). */
export const fromApi = (e: ApiEntry, userName: string): TimeEntry => ({
  id: String(e.id),
  employeeCode: e.employee_code,
  firstName: e.first_name,
  lastName: e.last_name,
  nickname: e.nickname || undefined,
  employeeType: e.employee_type,
  siteId: e.site_id,
  date: e.date,
  shift: e.shift ?? undefined,
  in: e.in,
  inMethod: e.in_method,
  out: e.out ?? undefined,
  outMethod: e.out_method ?? undefined,
  breaks: e.breaks,
  original: e.original ? { in: e.original.in, out: e.original.out ?? undefined } : undefined,
  status: e.status,
  pending: e.pending === "offsite" ? { kind: "offsite" } : e.pending === "no_shift" ? { kind: "noShift" } : undefined,
  siteSwitch: e.site_switch || undefined,
  rejectedNote: e.rejected_note || undefined,
  employeeUser: e.own ? userName : undefined,
  history: e.history.map((h) => ({ at: h.at, by: h.by, text: h.text, reason: h.reason || undefined })),
});

export async function loadEntries(userName: string) {
  const r = await get<{ entries: ApiEntry[]; late_thresholds: Record<string, number>; locked_months: Record<string, string[]> }>(BASE);
  return {
    entries: r.entries.map((e) => fromApi(e, userName)),
    lateThresholds: r.late_thresholds,
    lockedMonths: r.locked_months,
  };
}

/** Resolves with the entry as saved; rejects with a message the screen shows. */
export async function runEntryAction(id: string, action: EntryAction, userName: string): Promise<TimeEntry> {
  const body =
    action.type === "edit" ? { in: action.in, out: action.out, reason: action.reason }
      : action.type === "reject" ? { reason: action.reason }
        : {};
  try {
    const r = await post<{ entry: ApiEntry }>(`${BASE}${id}/${action.type}/`, body);
    return fromApi(r.entry, userName);
  } catch (e) {
    throw new Error(e instanceof ApiError && e.status !== 0 ? e.message : "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่");
  }
}
