import { ApiError, get, post } from "../api/client";
import type { EmployeeAction } from "./actions";
import type { NewEmployeeForm } from "./NewEmployeeScreen";
import type { Employee, EmployeeType, LeaveType, Shift, TermRequest } from "./types";

const BASE = "/api/backoffice/employees/";

interface ApiEmployee {
  code: string;
  type: EmployeeType;
  first_name: string;
  last_name: string;
  nickname: string;
  phone: string;
  email: string;
  birth_date?: string;
  id_card?: string;
  race?: string;
  nationality?: string;
  religion?: string;
  address?: Employee["address"];
  has_vehicle?: boolean;
  vehicle?: string;
  applicant_id?: string;
  site_id: string;
  position_id: string;
  shift: Shift | null;
  terms: { site_id: string; position_id: string; start: string; end: string; rate: number; approved_by: string; approved_at: string }[];
  request: { kind: TermRequest["kind"]; site_id: string; position_id: string; start: string; end: string; note: string; by: string; at: string } | null;
  declined: { kind: TermRequest["kind"]; reason: string; by: string; at: string } | null;
  hold: { kind: "suspended" | "terminated"; reason: string; by: string; at: string } | null;
  start_date: string;
  leaves: { id: string; type: LeaveType; start: string; end: string; note: string; by: string; at: string }[];
  pin_set: boolean;
  pin_sent_at: string | null;
  history: { at: string; by: string; text: string }[];
}

const or = <T,>(v: T | null | undefined) => v ?? undefined;
const blank = (v: string | undefined) => (v ? v : undefined);

export function fromApi(e: ApiEmployee): Employee {
  return {
    code: e.code,
    type: e.type,
    firstName: e.first_name,
    lastName: e.last_name,
    nickname: blank(e.nickname),
    phone: e.phone,
    email: e.email,
    birthDate: e.birth_date,
    idCard: e.id_card,
    race: e.race,
    nationality: e.nationality,
    religion: e.religion,
    address: e.address,
    hasVehicle: e.has_vehicle,
    vehicle: blank(e.vehicle),
    applicantId: e.applicant_id,
    siteId: e.site_id,
    positionId: e.position_id,
    shift: e.shift ?? { days: [], start: "09:00", end: "17:00" },
    terms: e.terms.map((t) => ({
      siteId: t.site_id, positionId: t.position_id, start: t.start, end: t.end, rate: t.rate,
      approvedBy: t.approved_by, approvedAt: t.approved_at,
    })),
    request: e.request ? {
      kind: e.request.kind, siteId: e.request.site_id, positionId: e.request.position_id, start: e.request.start,
      end: e.request.end, note: blank(e.request.note), by: e.request.by, at: e.request.at,
    } : undefined,
    declined: or(e.declined),
    hold: or(e.hold),
    startDate: e.start_date,
    leaves: e.leaves.map((l) => ({ ...l, note: blank(l.note) })),
    pinSet: e.pin_set,
    pinSentAt: or(e.pin_sent_at),
    history: e.history,
  };
}

export interface EmployeeList {
  employees: Employee[];
  /** The API's Bangkok date, so statuses match the server. */
  today: string;
}

export async function loadEmployees(): Promise<EmployeeList> {
  const r = await get<{ employees: ApiEmployee[]; today: string }>(BASE);
  return { employees: r.employees.map(fromApi), today: r.today };
}

/** Null when there is no such employee, or a site manager may not see them. */
export async function loadEmployee(code: string): Promise<Employee | null> {
  try {
    return fromApi((await get<{ employee: ApiEmployee }>(`${BASE}${encodeURIComponent(code)}/`)).employee);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** The number on the "พนักงาน" menu: requests waiting for this user to decide. */
export async function employeeWaiting(): Promise<number> {
  return (await get<{ waiting: number }>(`${BASE}summary/`)).waiting;
}

/** Does it at the API and resolves with the employee as it is now. */
export async function runEmployeeAction(code: string, a: EmployeeAction): Promise<Employee> {
  const call = async (name: string, body: unknown = {}) =>
    fromApi((await post<{ employee: ApiEmployee }>(`${BASE}${encodeURIComponent(code)}/${name}/`, body)).employee);
  switch (a.type) {
    case "editShift": return call("shift", a.shift);
    case "request": {
      const r = a.request;
      return call("request", r.kind === "extend"
        ? { kind: "extend", end: r.end, note: r.note ?? "" }
        : { kind: "rehire", site: r.siteId, position: r.positionId, start: r.start, end: r.end, note: r.note ?? "" });
    }
    case "cancelRequest": return call("cancel-request");
    case "approveRequest": return call("approve");
    case "declineRequest": return call("decline", { reason: a.reason });
    case "suspend": return call("suspend", { reason: a.reason });
    case "resume": return call("resume");
    case "terminate": return call("terminate", { reason: a.reason });
    case "resendPin": return call("resend-pin");
    case "addLeave": return call("leave", { type: a.leave.type, start: a.leave.start, end: a.leave.end, note: a.leave.note ?? "" });
    case "cancelLeave": return call("cancel-leave", { id: a.id });
  }
}

/** Adds a permanent employee; the API emails the set-PIN link. Resolves with the new code. */
export async function createEmployee(f: NewEmployeeForm): Promise<string> {
  const r = await post<{ employee: ApiEmployee }>(BASE, {
    first_name: f.firstName.trim(), last_name: f.lastName.trim(), nickname: f.nickname.trim(), phone: f.phone,
    email: f.email, site: f.siteId, position: f.positionId, shift: f.shift,
  });
  return r.employee.code;
}

/** What to tell the user when the API refused or could not be reached. */
export function employeeError(e: unknown) {
  if (!(e instanceof ApiError) || e.status === 0) return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  if (typeof e.body.detail === "string") return e.body.detail;
  const first = Object.values(e.body).find(Array.isArray) as unknown[] | undefined;
  return first ? String(first[0]) : "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง";
}

/** Rejects with a message the screens can show. */
export const withMessage = <T,>(p: Promise<T>) => p.catch((e) => { throw new Error(employeeError(e)); });
