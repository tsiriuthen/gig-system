import { get } from "../api/client";
import { fromApi, type ApiEntry } from "../time-entries/api";
import type { Range } from "./report";

/** Entries of the range, for every site this user sees (reports.md). */
export async function loadReport(range: Range, userName: string) {
  const r = await get<{ entries: ApiEntry[]; late_thresholds: Record<string, number> }>(
    "/api/backoffice/reports/", { from: range.from, to: range.to },
  );
  return { entries: r.entries.map((e) => fromApi(e, userName)), thresholds: r.late_thresholds };
}
