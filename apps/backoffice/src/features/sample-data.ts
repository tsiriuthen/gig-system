import type { Site } from "./shell/AppShell";

/** Sample data for stories and the demo pages until the API is wired up. */
export const SITES: Site[] = [
  { id: "siam", name: "สาขาสยาม" },
  { id: "ari", name: "สาขาอารีย์" },
  { id: "thonglor", name: "สาขาทองหล่อ" },
];

/** The sample "today" and the day before it. */
export const TODAY = "2026-12-02";
export const YESTERDAY = "2026-12-01";

/** The sample day is seen at this time. */
export const NOW = "10:42";
