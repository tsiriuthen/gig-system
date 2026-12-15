import { ApiError, get, post } from "../api/client";
import type { Role } from "../shell/nav";
import type { SettingsAction, SettingsData } from "./SettingsScreen";
import type { BackofficeUser, MasterPosition, Quotas, SiteRate } from "./types";

const BASE = "/api/backoffice/settings/";
type Dated = { at: string; by: string; text: string };

interface ApiData {
  users: {
    code: string; name: string; email: string; role: Role; invite_sent_at: string | null; password_set: boolean;
    last_login_at: string | null; disabled: { at: string; by: string } | null; history: Dated[];
  }[];
  candidates: { code: string; name: string; email: string }[];
  positions: { id: string; name: string; inactive: boolean; history: Dated[] }[];
  rates: { site_id: string; position_id: string; changes: SiteRate["changes"] }[];
  quotas: Quotas;
  quotas_updated: { at: string; by: string } | null;
}

const fromApi = (d: ApiData): SettingsData => ({
  users: d.users.map((u): BackofficeUser => ({
    code: u.code, name: u.name, email: u.email, role: u.role, passwordSet: u.password_set,
    inviteSentAt: u.invite_sent_at ?? undefined, lastLoginAt: u.last_login_at ?? undefined,
    disabled: u.disabled ?? undefined, history: u.history,
  })),
  candidates: d.candidates,
  positions: d.positions.map((p): MasterPosition => ({ id: p.id, name: p.name, inactive: p.inactive || undefined, history: p.history })),
  rates: d.rates.map((r) => ({ siteId: r.site_id, positionId: r.position_id, changes: r.changes })),
  quotas: d.quotas,
  quotasUpdated: d.quotas_updated ?? undefined,
});

export const loadSettings = async () => fromApi(await get<ApiData>(BASE));

/** The API's message, or the first field error. */
function message(e: unknown) {
  if (!(e instanceof ApiError) || e.status === 0) return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  if (typeof e.body.detail === "string") return e.body.detail;
  const first = Object.values(e.body).flat()[0];
  return typeof first === "string" ? first : e.message;
}

function request(a: SettingsAction): [string, unknown] {
  switch (a.section) {
    case "users": {
      const u = a.action;
      if (u.type === "add") return ["users/", { code: u.code, role: u.role }];
      return [`users/${u.code}/${u.type}/`, u.type === "role" ? { role: u.role } : {}];
    }
    case "positions": {
      const p = a.action;
      if (p.type === "add") return ["positions/", { name: p.name }];
      return [`positions/${p.id}/${p.type}/`, p.type === "rename" ? { name: p.name } : {}];
    }
    case "rates": {
      const r = a.action;
      const key = { site: r.siteId, position: r.positionId, from: r.from };
      return r.type === "set" ? ["rates/", { ...key, rate: r.rate.toFixed(2) }] : ["rates/cancel/", key];
    }
    case "leave":
      return ["leave/", a.quotas];
  }
}

/** Resolves with the page's data after the change; rejects with a message the screen shows. */
export async function runSettingsAction(a: SettingsAction): Promise<SettingsData> {
  const [path, body] = request(a);
  try {
    return fromApi(await post<ApiData>(`${BASE}${path}`, body));
  } catch (e) {
    throw new Error(message(e));
  }
}
