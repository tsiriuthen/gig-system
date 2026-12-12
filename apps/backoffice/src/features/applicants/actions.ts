import type { Site } from "../shell/AppShell";
import type { Role } from "../shell/nav";
import type { Applicant, Employment, Position } from "./types";

export type ApplicantAction =
  | { type: "send"; employment: Employment }
  | { type: "withdraw" }
  | { type: "approve"; employeeCode: string }
  | { type: "return"; reason: string }
  | { type: "reject"; reason: string };

/**
 * What an action does to an application. Used by the demo pages and stories so the flow can be clicked
 * through; the API does the same on the server.
 */
export function applyAction(ap: Applicant, action: ApplicantAction, by: string, today: string, sites: Site[], positions: Position[]): Applicant {
  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const positionName = (id: string) => positions.find((p) => p.id === id)?.name ?? id;
  const log = (text: string) => [...ap.history, { at: today, by, text }];
  switch (action.type) {
    case "send":
      return {
        ...ap, status: "awaiting_approval", since: today, employment: action.employment, returned: undefined,
        history: log(`ส่งให้${siteName(action.employment.siteId)} ตำแหน่ง${positionName(action.employment.positionId)}`),
      };
    case "withdraw":
      return { ...ap, status: "reviewing", since: today, history: log("ดึงกลับมาแก้ไข") };
    case "approve":
      return { ...ap, status: "hired", since: today, employeeCode: action.employeeCode, history: log(`อนุมัติ สร้างพนักงาน ${action.employeeCode} และส่งอีเมลตั้ง PIN`) };
    case "return":
      return { ...ap, status: "reviewing", since: today, returned: { by, reason: action.reason, at: today }, history: log(`ไม่อนุมัติ: ${action.reason}`) };
    case "reject":
      return { ...ap, status: "rejected", since: today, rejectReason: action.reason, history: log(`ไม่รับ: ${action.reason}`) };
  }
}

/** Message after an action, for the toast. */
export function actionMessage(action: ApplicantAction, ap: Applicant, managers: Record<string, string>) {
  const name = `${ap.firstName} ${ap.lastName}`;
  switch (action.type) {
    case "send": return `ส่งใบสมัครของ${name}ให้ ${managers[action.employment.siteId] ?? "ผู้บริหารสาขา"} แล้ว`;
    case "withdraw": return `ดึงใบสมัครของ${name}กลับมาแก้ไขแล้ว`;
    case "approve": return `รับ${name}แล้ว ส่งอีเมลตั้ง PIN ไปที่ ${ap.email}`;
    case "return": return `ส่งใบสมัครของ${name}กลับให้ HR แล้ว`;
    case "reject": return `ไม่รับใบสมัครของ${name}แล้ว`;
  }
}

/** Applications this user may see (applicants.md, สิทธิ์): HR and admins see all, a site manager only those sent to their sites. */
export function visibleTo(role: Role, siteIds: string[], list: Applicant[]) {
  if (role !== "manager") return list;
  return list.filter((a) => a.employment && siteIds.includes(a.employment.siteId) && (a.status === "awaiting_approval" || a.status === "hired"));
}

/** Number on the "ใบสมัคร" menu item (C3): HR's waiting pile, or the manager's. */
export function applicantBadge(role: Role, visible: Applicant[]) {
  return visible.filter((a) => a.status === (role === "manager" ? "awaiting_approval" : "reviewing")).length;
}
