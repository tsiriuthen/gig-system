import type { PresenceStatus } from "./DashboardScreen";

/** One place for each status' name and colours: bar and dots use `dot`, table badges use `tone`. */
export const STATUS: Record<PresenceStatus, { label: string; tone: string; dot: string }> = {
  working: { label: "ทำงานอยู่", tone: "badge-success", dot: "bg-green-600" },
  late: { label: "สาย", tone: "badge-warning", dot: "bg-amber-500" },
  on_break: { label: "พักเบรก", tone: "bg-sky-100 text-sky-900", dot: "bg-sky-400" },
  offsite_pending: { label: "นอกสถานที่ (รออนุมัติ)", tone: "bg-violet-100 text-violet-900", dot: "bg-violet-500" },
  clocked_out: { label: "ออกงานแล้ว", tone: "bg-stone-200 text-stone-800", dot: "bg-stone-400" },
  auto_closed: { label: "ระบบปิดให้", tone: "bg-pink-100 text-pink-900", dot: "bg-pink-500" },
  on_leave: { label: "ลา", tone: "bg-teal-100 text-teal-900", dot: "bg-teal-500" },
  not_arrived: { label: "ยังไม่มา", tone: "badge-error", dot: "bg-red-600" },
};

/** Statuses that can show up on today vs. on a day that is over. */
export const TODAY_STATUSES: PresenceStatus[] = ["working", "late", "on_break", "offsite_pending", "clocked_out", "on_leave", "not_arrived"];
export const PAST_STATUSES: PresenceStatus[] = ["clocked_out", "auto_closed", "offsite_pending", "on_leave", "not_arrived"];

/** On a day that is over, "not arrived" means absent. */
export const statusLabel = (s: PresenceStatus, past: boolean) => (past && s === "not_arrived" ? "ขาดงาน" : STATUS[s].label);
