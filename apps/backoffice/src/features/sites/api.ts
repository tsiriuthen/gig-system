import { ApiError, get, post } from "../api/client";
import type { SiteAction } from "./actions";
import type { SiteSaved } from "./SitesScreen";
import { parseLocation, type ManagerCandidate, type SiteDraft, type SiteInfo } from "./types";

const BASE = "/api/backoffice/sites/";

interface ApiSite {
  id: string;
  name: string;
  address: string;
  location: { lat: number; lng: number } | null;
  hours: SiteInfo["hours"];
  late_threshold: number;
  managers: string[];
  closed: { at: string; by: string } | null;
  station_count: number;
  history: SiteInfo["history"];
}

interface ApiCandidate { code: string; name: string; email: string; has_account: boolean }

const fromApi = (s: ApiSite): SiteInfo => ({
  id: s.id,
  name: s.name,
  address: s.address || undefined,
  location: s.location ?? undefined,
  hours: s.hours,
  lateThreshold: s.late_threshold,
  managers: s.managers,
  closed: s.closed ?? undefined,
  history: s.history,
});

const person = (c: ApiCandidate): ManagerCandidate => ({ code: c.code, name: c.name, email: c.email, hasAccount: c.has_account });

export async function loadSites() {
  const r = await get<{ sites: ApiSite[]; candidates: ApiCandidate[] }>(BASE);
  return {
    siteInfos: r.sites.map(fromApi),
    stationCounts: Object.fromEntries(r.sites.map((s) => [s.id, s.station_count])),
    candidates: r.candidates.map(person),
  };
}

const form = (d: SiteDraft) => {
  const at = parseLocation(d.locationText);
  return {
    name: d.name.trim(), address: d.address?.trim() ?? "", lat: at?.lat ?? null, lng: at?.lng ?? null,
    hours: d.hours, late_threshold: d.lateThreshold,
  };
};

/** The first field error, or the API's message. */
function message(e: unknown) {
  if (!(e instanceof ApiError) || e.status === 0) return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  if (typeof e.body.detail === "string") return e.body.detail;
  const first = Object.values(e.body).flat().find((x) => typeof x === "string" || (x && typeof x === "object"));
  if (typeof first === "string") return first;
  if (first && typeof first === "object") return String(Object.values(first).flat()[0] ?? e.message);
  return e.message;
}

/** Resolves with the site as saved; rejects with a message the screen shows. */
export async function runSiteAction(id: string, a: SiteAction): Promise<SiteSaved> {
  const path =
    a.type === "create" ? ["", form(a.draft)]
      : a.type === "save" ? [`${id}/`, form(a.draft)]
        : a.type === "addManager" ? [`${id}/managers/`, { code: a.code }]
          : a.type === "removeManager" ? [`${id}/managers/${a.code}/remove/`, {}]
            : [`${id}/${a.type}/`, {}];
  try {
    const r = await post<{ site: ApiSite; candidates: ApiCandidate[] }>(`${BASE}${path[0]}`, path[1]);
    return { site: fromApi(r.site), stationCount: r.site.station_count, candidates: r.candidates.map(person) };
  } catch (e) {
    throw new Error(message(e));
  }
}
