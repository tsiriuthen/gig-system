import { leaveOn, type Employee } from "../employees/types";
import type { TodayEntry } from "./TodayTable";

/**
 * Marks people whose recorded leave covers the day as on leave (employees.md → การลา).
 * Someone who clocked in anyway keeps the status from their time entry: they came to work.
 * The API will do the same on the server; until then the demo pages and stories use this.
 */
export function withLeaves(entries: TodayEntry[], employees: Employee[], date: string): TodayEntry[] {
  const byCode = new Map(employees.map((e) => [e.code, e]));
  return entries.map((entry) => {
    if (entry.clockIn) return entry;
    const e = byCode.get(entry.code);
    const leave = e && leaveOn(e, date);
    return leave ? { ...entry, status: "on_leave", leave: leave.type } : entry;
  });
}
