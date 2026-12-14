import { ApiError, get, post } from "../api/client";
import type { SiteRate } from "../settings/types";
import type { ApplicantAction } from "./actions";
import type { Applicant, ApplicantActionName, ApplicantStatus, Position } from "./types";

/** Calls for the applicant pages. See "API" in docs/requirements/backoffice/applicants.md. */
const BASE = "/api/backoffice/applications";
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export type ApplicantTab = ApplicantStatus | "all";

export interface ApplicantQuery {
  tab: ApplicantTab;
  q: string;
  /** "all" or a site id. */
  preferred: string;
  page: number;
  pageSize: number;
}

export interface ApplicantPage {
  rows: Applicant[];
  total: number;
  page: number;
  counts: Record<ApplicantTab, number>;
}

type SiteRef = { id: string; name: string } | null;

interface Row {
  id: number; no: string; first_name: string; last_name: string; nickname: string; phone: string; email: string;
  preferred_sites: { id: string; name: string }[]; days: string[]; time_slots: string[];
  applied_at: string; status: ApplicantStatus; since: string; employment_site: SiteRef; returned: boolean;
}

interface Detail extends Row {
  birth_date: string; id_card: string; race: string; nationality: string; religion: string;
  address: { line1: string; line2: string; subdistrict: string; district: string; province: string; zip: string };
  has_vehicle: boolean | null; vehicle: string; experience: string;
  employment: null | {
    site: { id: string; name: string }; start: string; end: string;
    position: { id: string; name: string }; note: string;
  };
  returned_info: null | { by: string; reason: string; at: string };
  reject_reason: string;
  employee: null | { code: string; pin_set: boolean; pin_email: null | { sent: boolean; to: string } };
  history: { at: string; by: string; text: string }[];
  actions: ApplicantActionName[];
  pin_email_sent?: boolean;
}

/** A Bangkok calendar date, "2026-12-14", from an API timestamp. */
export const bangkokDate = (iso: string | Date) =>
  new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

function fromRow(r: Row): Applicant {
  return {
    id: String(r.id),
    no: r.no,
    firstName: r.first_name,
    lastName: r.last_name,
    nickname: r.nickname || undefined,
    phone: r.phone,
    email: r.email,
    preferredSites: r.preferred_sites.map((s) => s.id),
    days: r.days.map((d) => DAYS.indexOf(d)).filter((i) => i >= 0),
    times: r.time_slots,
    appliedAt: bangkokDate(r.applied_at),
    status: r.status,
    since: bangkokDate(r.since),
    // The list only says where it was sent; the drawer loads the rest.
    employment: r.employment_site ? { siteId: r.employment_site.id, start: "", end: "", positionId: "" } : undefined,
    returned: r.returned ? { by: "", reason: "", at: "" } : undefined,
    // Filled in from the detail.
    birthDate: "", idCard: "", race: "", nationality: "", religion: "",
    address: { line1: "", subdistrict: "", district: "", province: "", zip: "" },
    hasVehicle: false,
    history: [],
  };
}

function fromDetail(d: Detail): Applicant {
  return {
    ...fromRow(d),
    birthDate: d.birth_date,
    idCard: d.id_card,
    race: d.race,
    nationality: d.nationality,
    religion: d.religion,
    address: { ...d.address, line2: d.address.line2 || undefined },
    hasVehicle: !!d.has_vehicle,
    vehicle: d.vehicle || undefined,
    experience: d.experience || undefined,
    employment: d.employment
      ? { siteId: d.employment.site.id, start: d.employment.start, end: d.employment.end, positionId: d.employment.position.id, note: d.employment.note || undefined }
      : undefined,
    returned: d.returned_info && d.status === "reviewing"
      ? { by: d.returned_info.by, reason: d.returned_info.reason, at: bangkokDate(d.returned_info.at) }
      : undefined,
    rejectReason: d.reject_reason || undefined,
    employeeCode: d.employee?.code,
    pinSet: d.employee?.pin_set,
    pinEmail: d.employee?.pin_email ?? undefined,
    history: d.history.map((h) => ({ ...h, at: bangkokDate(h.at) })),
    actions: d.actions,
  };
}

export async function loadApplicants(query: ApplicantQuery, siteId: string): Promise<ApplicantPage> {
  const res = await get<{ count: number; page: number; counts: Record<ApplicantTab, number>; results: Row[] }>(`${BASE}/`, {
    status: query.tab,
    q: query.q.trim(),
    preferred_site: query.preferred === "all" ? undefined : query.preferred,
    site: siteId === "all" ? undefined : siteId,
    page: query.page,
    page_size: query.pageSize,
  });
  return { rows: res.results.map(fromRow), total: res.count, page: res.page, counts: res.counts };
}

/** null: not found, or not this user's to see. */
export async function loadApplicant(id: string): Promise<Applicant | null> {
  try {
    return fromDetail(await get<Detail>(`${BASE}/${id}/`));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export interface FormOptions {
  positions: Position[];
  rates: SiteRate[];
  managers: Record<string, string>;
}

export async function loadOptions(): Promise<FormOptions> {
  const res = await get<{
    positions: Position[];
    rates: { site_id: string; position_id: string; changes: { rate: number; from: string }[] }[];
    managers: Record<string, string>;
  }>(`${BASE}/options/`);
  return {
    positions: res.positions,
    rates: res.rates.map((r) => ({ siteId: r.site_id, positionId: r.position_id, changes: r.changes.map((c) => ({ ...c, by: "", at: c.from })) })),
    managers: res.managers,
  };
}

export interface ActionResult {
  applicant: Applicant;
  /** Approve and resend: false when the PIN email did not go out. */
  pinEmailSent?: boolean;
}

export async function runAction(id: string, action: ApplicantAction): Promise<ActionResult> {
  const call = (path: string, body?: unknown) => post<Detail>(`${BASE}/${id}/${path}/`, body);
  let d: Detail;
  switch (action.type) {
    case "send": {
      const e = action.employment;
      d = await call("send", { site: e.siteId, start: e.start, end: e.end, position: e.positionId, note: e.note ?? "" });
      break;
    }
    case "withdraw": d = await call("recall"); break;
    case "approve": d = await call("approve"); break;
    case "return": d = await call("return", { reason: action.reason }); break;
    case "reject": d = await call("reject", { reason: action.reason }); break;
    case "resend_pin": d = await call("resend-pin-email"); break;
  }
  return { applicant: fromDetail(d), pinEmailSent: d.pin_email_sent };
}

/** What to tell the user when an action did not go through. */
export function actionError(e: unknown): string {
  if (!(e instanceof ApiError) || e.status === 0) return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  if (e.status === 400) {
    // Field errors, e.g. {"start": ["วันเริ่มต้องไม่ก่อนวันนี้"]}: the form checks most of these already.
    const messages = Object.values(e.body).flat().filter((m): m is string => typeof m === "string");
    if (messages.length) return messages.join(" ");
  }
  return e.message.startsWith("API ") ? "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง" : e.message;
}
