import { NOW, TODAY } from "../sample-data";
import type { SiteInfo } from "../sites/types";
import type { Station } from "./types";

const HR = "วรรณา ศรีสุข";
const ADMIN = "ธนา ผู้ดูแล";

/** The sample moment: TODAY at NOW (Wednesday 10:42). */
export const NOW_AT = `${TODAY}T${NOW}`;
const at = (time: string) => `${TODAY}T${time}`;

/**
 * At 10:42 on Wednesday: สยาม and อารีย์ are open, ทองหล่อ opens at 11:00, บางนา is closed for good.
 * One device is offline during opening hours (ห้องพนักงาน สยาม), one only outside them (ทองหล่อ).
 */
export const STATIONS: Station[] = [
  { id: "st1", siteId: "siam", name: "หน้าร้าน", createdAt: "2025-03-02T09:00", createdBy: ADMIN, registeredAt: "2025-03-02T09:20", lastSeenAt: at("10:42") },
  { id: "st2", siteId: "siam", name: "ห้องพนักงาน", createdAt: "2025-05-10T13:00", createdBy: HR, registeredAt: "2025-05-10T13:05", lastSeenAt: at("08:31") },
  { id: "st3", siteId: "ari", name: "เคาน์เตอร์", createdAt: "2025-06-15T10:00", createdBy: ADMIN, registeredAt: "2025-06-15T10:30", lastSeenAt: at("10:40") },
  { id: "st4", siteId: "ari", name: "หลังร้าน", createdAt: at("09:15"), createdBy: HR, codeExpiresAt: "2026-12-03T09:15" },
  { id: "st5", siteId: "thonglor", name: "หน้าร้าน", createdAt: "2025-09-01T11:00", createdBy: ADMIN, registeredAt: "2025-09-01T11:10", lastSeenAt: at("02:05") },
  { id: "st8", siteId: "thonglor", name: "ชั้น 2", createdAt: "2026-11-28T14:00", createdBy: HR, codeExpiresAt: "2026-11-29T14:00" },
  { id: "st6", siteId: "bangna", name: "หน้าร้าน", createdAt: "2025-01-10T10:00", createdBy: ADMIN, registeredAt: "2025-01-10T10:15", lastSeenAt: "2026-11-01T09:58", revoked: { at: "2026-11-01T10:00", by: HR } },
  { id: "st7", siteId: "siam", name: "เครื่องเก่า", createdAt: "2025-03-01T09:00", createdBy: ADMIN, registeredAt: "2025-03-01T09:10", lastSeenAt: "2026-06-10T16:00", revoked: { at: "2026-06-10T16:30", by: HR } },
];

/** Devices that are registered and not revoked, per site. */
export const stationCounts = (list: Station[]) =>
  list.reduce<Record<string, number>>((out, s) => {
    if (s.registeredAt && !s.revoked) out[s.siteId] = (out[s.siteId] ?? 0) + 1;
    return out;
  }, {});

const NAMES = ["หน้าร้าน", "หลังร้าน", "ห้องพนักงาน"];

/** One to three devices for every open site in a long list; every seventh is offline, every eleventh waits for setup. */
export function manyStations(sites: SiteInfo[]): Station[] {
  let n = 0;
  return sites.filter((s) => !s.closed).flatMap((site, i) =>
    NAMES.slice(0, (i % 3) + 1).map((name): Station => {
      n++;
      const id = `ms${n}`;
      if (n % 11 === 0) return { id, siteId: site.id, name, createdAt: at("08:00"), createdBy: HR, codeExpiresAt: "2026-12-03T08:00" };
      return {
        id, siteId: site.id, name, createdAt: "2026-01-05T10:00", createdBy: ADMIN, registeredAt: "2026-01-05T10:20",
        lastSeenAt: n % 7 === 0 ? at(`0${n % 9}:15`) : at("10:41"),
      };
    }),
  );
}
