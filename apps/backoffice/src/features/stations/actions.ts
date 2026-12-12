import { CODE_HOURS, addHours, type Station } from "./types";

/** What HR or an admin can do on the Stations page (stations.md). */
export type StationAction =
  | { type: "create"; id: string; siteId: string; name: string }
  | { type: "newCode" }
  | { type: "rename"; name: string }
  | { type: "cancelCode" }
  | { type: "revoke" };

/** The list after an action. The setup code itself is never stored here: it is shown once (R13-Q3). */
export function applyStationAction(list: Station[], id: string, a: StationAction, by: string, now: string): Station[] {
  if (a.type === "create") {
    return [...list, { id: a.id, siteId: a.siteId, name: a.name.trim(), createdAt: now, createdBy: by, codeExpiresAt: addHours(now, CODE_HOURS) }];
  }
  if (a.type === "cancelCode") return list.filter((s) => s.id !== id);
  return list.map((s) => {
    if (s.id !== id) return s;
    if (a.type === "newCode") return { ...s, codeExpiresAt: addHours(now, CODE_HOURS) };
    if (a.type === "rename") return { ...s, name: a.name.trim() };
    return { ...s, revoked: { at: now, by } };
  });
}

export function stationMessage(a: StationAction, s: Station | undefined, siteName: string) {
  const name = a.type === "create" ? a.name.trim() : s?.name ?? "";
  switch (a.type) {
    case "create": return `สร้างรหัสสำหรับ ${name} ${siteName} แล้ว`;
    case "newCode": return `สร้างรหัสใหม่ให้ ${name} แล้ว รหัสเดิมใช้ไม่ได้`;
    case "rename": return `เปลี่ยนชื่อเป็น ${name} แล้ว`;
    case "cancelCode": return `ยกเลิกรหัสของ ${name} แล้ว`;
    case "revoke": return `ยกเลิกเครื่อง ${name} ${siteName} แล้ว`;
  }
}
