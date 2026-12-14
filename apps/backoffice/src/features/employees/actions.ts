import { thaiDate } from "../dashboard/thaiDate";
import { rateFor, type SiteRate } from "../settings/types";
import type { Site } from "../shell/AppShell";
import type { Role } from "../shell/nav";
import type { Position } from "../applicants/types";
import { LEAVE_LABEL, fullName, type Employee, type Leave, type Shift, type TermRequest } from "./types";

export type EmployeeAction =
  | { type: "request"; request: Omit<TermRequest, "by" | "at"> }
  | { type: "cancelRequest" }
  | { type: "approveRequest" }
  | { type: "declineRequest"; reason: string }
  | { type: "suspend"; reason: string }
  | { type: "resume" }
  | { type: "terminate"; reason: string }
  | { type: "resendPin" }
  | { type: "editShift"; shift: Shift }
  | { type: "addLeave"; leave: Omit<Leave, "id" | "by" | "at"> }
  | { type: "cancelLeave"; id: string };

export interface EmployeeContext {
  sites: Site[];
  positions: Position[];
  rates: SiteRate[];
}

const dateRange = (a: string, b: string) => (a === b ? thaiDate(a) : `${thaiDate(a)} – ${thaiDate(b)}`);

const KIND = { extend: "ขยายช่วงจ้าง", rehire: "จ้างซ้ำ" };

/**
 * What an action does to an employee. Used by the demo pages and stories so the flow can be clicked
 * through; the API does the same on the server.
 */
export function applyEmployeeAction(e: Employee, action: EmployeeAction, by: string, today: string, ctx: EmployeeContext): Employee {
  const siteName = (id: string) => ctx.sites.find((s) => s.id === id)?.name ?? id;
  const log = (text: string) => [...e.history, { at: today, by, text }];
  switch (action.type) {
    case "request": {
      const r = action.request;
      const text = r.kind === "extend"
        ? `ขอขยายช่วงจ้างถึง ${thaiDate(r.end)}`
        : `ขอจ้างซ้ำที่${siteName(r.siteId)} ${thaiDate(r.start)} – ${thaiDate(r.end)}`;
      return { ...e, request: { ...r, by, at: today }, declined: undefined, history: log(text) };
    }
    case "cancelRequest":
      return { ...e, request: undefined, history: log(`ยกเลิกคำขอ${e.request ? KIND[e.request.kind] : ""}`) };
    case "approveRequest": {
      const r = e.request;
      if (!r) return e;
      // Locked at the rate in effect on the approval day (R3-Q3, R16-Q3).
      const rate = rateFor(ctx.rates, r.siteId, r.positionId, today).current?.rate ?? 0;
      return {
        ...e,
        siteId: r.siteId,
        positionId: r.positionId,
        terms: [...e.terms, { siteId: r.siteId, positionId: r.positionId, start: r.start, end: r.end, rate, approvedBy: by, approvedAt: today }],
        request: undefined,
        history: log(`อนุมัติ${KIND[r.kind]} ${thaiDate(r.start)} – ${thaiDate(r.end)} ค่าแรง ${rate} บาท/ชม.`),
      };
    }
    case "declineRequest":
      return {
        ...e,
        request: undefined,
        declined: e.request && { kind: e.request.kind, reason: action.reason, by, at: today },
        history: log(`ไม่อนุมัติ${e.request ? KIND[e.request.kind] : ""}: ${action.reason}`),
      };
    case "suspend":
      return { ...e, hold: { kind: "suspended", reason: action.reason, by, at: today }, history: log(`พักงาน: ${action.reason}`) };
    case "resume":
      return { ...e, hold: undefined, history: log("เปิดกลับ") };
    case "terminate":
      // A pending request goes with the employment.
      return { ...e, request: undefined, hold: { kind: "terminated", reason: action.reason, by, at: today }, history: log(`เลิกจ้าง: ${action.reason}`) };
    case "resendPin":
      return { ...e, pinSentAt: today, history: log(`ส่งลิงก์ตั้ง PIN ไปที่ ${e.email} อีกครั้ง`) };
    case "editShift":
      return { ...e, shift: action.shift, history: log("แก้กะงาน มีผลตั้งแต่วันถัดไป") };
    case "addLeave": {
      const l = action.leave;
      const id = `lv${(e.leaves?.length ?? 0) + 1}-${l.start}`;
      return {
        ...e,
        leaves: [...(e.leaves ?? []), { ...l, id, by, at: today }],
        history: log(`บันทึก${LEAVE_LABEL[l.type]} ${dateRange(l.start, l.end)}${l.note ? `: ${l.note}` : ""}`),
      };
    }
    case "cancelLeave": {
      const l = e.leaves?.find((x) => x.id === action.id);
      if (!l) return e;
      return { ...e, leaves: e.leaves?.filter((x) => x.id !== l.id), history: log(`ยกเลิก${LEAVE_LABEL[l.type]} ${dateRange(l.start, l.end)}`) };
    }
  }
}

/** Message after an action, for the toast. */
export function employeeMessage(action: EmployeeAction, e: Employee, managers: Record<string, string>) {
  const name = fullName(e);
  switch (action.type) {
    case "request": return `ส่งคำขอ${KIND[action.request.kind]}ของ${name}ให้ ${managers[action.request.siteId] ?? "ผู้บริหารสาขา"} แล้ว`;
    case "cancelRequest": return `ยกเลิกคำขอของ${name}แล้ว`;
    case "approveRequest": return e.request?.kind === "rehire"
      ? `อนุมัติจ้าง${name}ซ้ำแล้ว เริ่ม ${thaiDate(e.request.start)}`
      : `อนุมัติขยายช่วงจ้างของ${name}ถึง ${e.request ? thaiDate(e.request.end) : ""} แล้ว`;
    case "declineRequest": return `ไม่อนุมัติคำขอของ${name} แจ้ง HR แล้ว`;
    case "suspend": return `พักงาน${name}แล้ว ปิดบัญชีลงเวลาแล้ว`;
    case "resume": return `เปิดกลับให้${name}แล้ว`;
    case "terminate": return `เลิกจ้าง${name}แล้ว ปิดบัญชีลงเวลาแล้ว`;
    case "resendPin": return `ส่งลิงก์ตั้ง PIN ไปที่ ${e.email} อีกครั้งแล้ว`;
    case "editShift": return `บันทึกกะใหม่ของ${name}แล้ว มีผลตั้งแต่พรุ่งนี้`;
    case "addLeave": return `บันทึก${LEAVE_LABEL[action.leave.type]}ของ${name}แล้ว`;
    case "cancelLeave": return `ยกเลิกวันลาของ${name}แล้ว`;
  }
}

/** HR and admins see everyone; a site manager sees their sites' staff and requests to hire into them (employees.md, [เสนอ]). */
export function visibleEmployees(role: Role, siteIds: string[], list: Employee[]) {
  if (role !== "manager") return list;
  return list.filter((e) => siteIds.includes(e.siteId) || (e.request && siteIds.includes(e.request.siteId)));
}

/** Number on the "พนักงาน" menu item: requests waiting for this approver. */
export function employeeBadge(role: Role, visible: Employee[]) {
  return role === "hr" ? 0 : visible.filter((e) => e.request).length;
}
