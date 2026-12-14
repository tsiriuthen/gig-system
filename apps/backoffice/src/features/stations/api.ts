import { get, patch, post, del, ApiError } from "../api/client";
import type { SiteInfo } from "../sites/types";
import type { StationAction } from "./actions";
import type { Station } from "./types";

interface ApiStation {
  id: string;
  site_id: string;
  name: string;
  created_at: string;
  created_by: string;
  code_expires_at: string | null;
  registered_at: string | null;
  last_seen_at: string | null;
  revoked: { at: string; by: string } | null;
}

interface ApiSite {
  id: string;
  name: string;
  hours: { days: number[]; start: string; end: string };
}

export interface StationsData {
  stations: Station[];
  /** Only what the Stations page reads: name and opening hours. */
  siteInfos: SiteInfo[];
  /** The API's clock, Bangkok "YYYY-MM-DDTHH:mm". */
  now: string;
}

const fromApi = (s: ApiStation): Station => ({
  id: s.id,
  siteId: s.site_id,
  name: s.name,
  createdAt: s.created_at,
  createdBy: s.created_by,
  codeExpiresAt: s.code_expires_at ?? undefined,
  registeredAt: s.registered_at ?? undefined,
  lastSeenAt: s.last_seen_at ?? undefined,
  revoked: s.revoked ?? undefined,
});

export async function loadStations(): Promise<StationsData> {
  const r = await get<{ stations: ApiStation[]; sites: ApiSite[]; now: string }>("/api/backoffice/stations/");
  return {
    stations: r.stations.map(fromApi),
    siteInfos: r.sites.map((s) => ({ id: s.id, name: s.name, hours: s.hours, lateThreshold: 15, managers: [], history: [] })),
    now: r.now,
  };
}

/** Does it at the API. A new code comes back once, to show in the dialog. */
export async function runStationAction(id: string, a: StationAction): Promise<{ stationId: string; code?: string }> {
  const base = "/api/backoffice/stations/";
  switch (a.type) {
    case "create": {
      const r = await post<{ station: ApiStation; code: string }>(base, { site: a.siteId, name: a.name.trim() });
      return { stationId: r.station.id, code: r.code };
    }
    case "newCode":
      return { stationId: id, code: (await post<{ code: string }>(`${base}${id}/code/`)).code };
    case "rename":
      await patch(`${base}${id}/`, { name: a.name.trim() });
      return { stationId: id };
    case "cancelCode":
      await del(`${base}${id}/`);
      return { stationId: id };
    case "revoke":
      await post(`${base}${id}/revoke/`);
      return { stationId: id };
  }
}

/** What to tell HR when the API refused or could not be reached. */
export function stationError(e: unknown) {
  if (!(e instanceof ApiError) || e.status === 0) return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  const name = e.body.name;
  if (Array.isArray(name)) return String(name[0]);
  return e.message.startsWith("API ") ? "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง" : e.message;
}
