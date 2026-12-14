import { ApiError, get, post } from "../api/client";
import type { LatLng, OffsiteRequest } from "./types";
import type { OffsiteAction } from "./OffsiteScreen";

const BASE = "/api/backoffice/offsite/";

interface ApiRequest {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  nickname: string;
  site_id: string;
  action: "in" | "out";
  date: string;
  time: string;
  shift: { start: string; end: string } | null;
  location: { lat: number; lng: number; accuracy: number } | null;
  reason: string;
  status: OffsiteRequest["status"];
  decision: { by: string; at: string; note: string } | null;
  own: boolean;
}

/** `userName` marks the user's own requests, which canDecide() refuses (R1-Q6). */
const fromApi = (r: ApiRequest, userName: string): OffsiteRequest => ({
  id: String(r.id),
  employeeCode: r.employee_code,
  firstName: r.first_name,
  lastName: r.last_name,
  nickname: r.nickname || undefined,
  siteId: r.site_id,
  action: r.action,
  date: r.date,
  time: r.time,
  shift: r.shift ?? undefined,
  location: r.location ?? undefined,
  reason: r.reason,
  status: r.status,
  decision: r.decision ? { by: r.decision.by, at: r.decision.at, note: r.decision.note || undefined } : undefined,
  requesterUser: r.own ? userName : undefined,
});

export async function loadOffsite(userName: string) {
  const r = await get<{ requests: ApiRequest[]; site_locations: Record<string, LatLng> }>(BASE);
  return { requests: r.requests.map((x) => fromApi(x, userName)), siteLocations: r.site_locations };
}

/** Resolves with the request as decided; rejects with a message the screen shows. */
export async function decideOffsite(id: string, action: OffsiteAction, userName: string): Promise<OffsiteRequest> {
  try {
    const r = action.type === "approve"
      ? await post<{ request: ApiRequest }>(`${BASE}${id}/approve/`)
      : await post<{ request: ApiRequest }>(`${BASE}${id}/reject/`, { reason: action.reason });
    return fromApi(r.request, userName);
  } catch (e) {
    throw new Error(e instanceof ApiError && e.status !== 0 ? e.message : "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่");
  }
}
