import type { Role } from "../shell/nav";
import { awaiting, canDecide, fullName, needsAdjust, type TimeEntry } from "./types";

export type EntryAction =
  | { type: "edit"; in: string; out: string; reason: string }
  | { type: "confirm" }
  | { type: "approve" }
  | { type: "reject"; reason: string };

const range = (a: string, b?: string) => `${a}–${b ?? "?"}`;

export function applyEntryAction(e: TimeEntry, a: EntryAction, userName: string, today: string): TimeEntry {
  const log = (text: string, reason?: string) => [{ at: today, by: userName, text, reason }, ...e.history];
  switch (a.type) {
    case "edit":
      return {
        ...e,
        in: a.in,
        out: a.out,
        original: e.original ?? { in: e.in, out: e.out },
        inMethod: e.in === a.in ? e.inMethod : "manual",
        outMethod: e.out === a.out ? e.outMethod : "manual",
        status: "edited",
        pending: undefined,
        rejectedNote: undefined,
        history: log(`ปรับเวลา ${range(e.in, e.out)} เป็น ${range(a.in, a.out)}`, a.reason),
      };
    case "confirm":
      return { ...e, status: "edited", history: log(`ยืนยันเวลา ${range(e.in, e.out)} ตามที่ลงไว้`) };
    case "approve":
      return { ...e, status: "normal", pending: undefined, history: log("อนุมัติการลงเวลาในวันที่ไม่มีกะ") };
    case "reject":
      return { ...e, status: "rejected", pending: undefined, rejectedNote: a.reason, history: log("ไม่อนุมัติการลงเวลาในวันที่ไม่มีกะ", a.reason) };
  }
}

export function entryMessage(a: EntryAction, e: TimeEntry) {
  const name = fullName(e);
  switch (a.type) {
    case "edit": return `ปรับเวลาของ${name}แล้ว`;
    case "confirm": return `ยืนยันเวลาของ${name}แล้ว`;
    case "approve": return `อนุมัติการลงเวลาของ${name}แล้ว`;
    case "reject": return `ไม่อนุมัติการลงเวลาของ${name}แล้ว`;
  }
}

/** Menu badge: temporary entries to adjust plus permanent days without a shift this user may decide. */
export const entryBadge = (role: Role, userName: string, siteIds: string[], list: TimeEntry[]) =>
  list.filter((e) => needsAdjust(e) || (awaiting(e) && canDecide(role, userName, siteIds, e))).length;
