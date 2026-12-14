import type { Site } from "../shell/AppShell";
import type { Role } from "../shell/nav";
import type { Applicant, ApplicantActionName, Employment, Position } from "./types";

export type ApplicantAction =
  | { type: "send"; employment: Employment }
  | { type: "withdraw" }
  | { type: "approve"; employeeCode: string }
  | { type: "return"; reason: string }
  | { type: "reject"; reason: string }
  | { type: "resend_pin" };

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
    case "resend_pin":
      return { ...ap, pinEmail: { sent: true, to: ap.email }, history: log(`ส่งอีเมลลิงก์ตั้ง PIN ไปที่ ${ap.email}`) };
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
    case "resend_pin": return `ส่งลิงก์ตั้ง PIN ใหม่ไปที่ ${ap.email} แล้ว`;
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

/** A message in the corner after an action: done, or why it did not go through. */
export interface Notice {
  text: string;
  tone: "success" | "warning" | "error";
}

const SAMPLE_RULES: Record<ApplicantActionName, (role: Role) => boolean> = {
  send: (r) => r !== "manager",
  reject: (r) => r !== "manager",
  recall: (r) => r === "hr",
  approve: (r) => r !== "hr",
  return: (r) => r !== "hr",
  resend_pin_email: () => true,
};

/** Whether the signed-in user may do this now: the API says so per application; sample data goes by role. */
export const can = (ap: Applicant, role: Role, action: ApplicantActionName) =>
  ap.actions ? ap.actions.includes(action) : SAMPLE_RULES[action](role);
