import { daysLabel, timeLabel } from "../employees/types";
import { locationText, parseLocation, type ManagerCandidate, type SiteDraft, type SiteInfo } from "./types";

export type SiteAction =
  | { type: "create"; id: string; draft: SiteDraft }
  | { type: "save"; draft: SiteDraft }
  | { type: "addManager"; code: string }
  | { type: "removeManager"; code: string }
  | { type: "close" }
  | { type: "reopen" };

const fromDraft = (d: SiteDraft) => ({
  name: d.name.trim(),
  address: d.address?.trim() || undefined,
  location: parseLocation(d.locationText),
  hours: d.hours,
  lateThreshold: d.lateThreshold,
});

/** What changed, for the history line. */
function changes(s: SiteInfo, d: SiteDraft) {
  const next = fromDraft(d);
  const out: string[] = [];
  if (next.name !== s.name) out.push(`ชื่อเป็น "${next.name}"`);
  if ((next.address ?? "") !== (s.address ?? "")) out.push("ที่อยู่");
  if (locationText(next.location) !== locationText(s.location)) out.push("พิกัด");
  if (daysLabel(next.hours.days) !== daysLabel(s.hours.days) || timeLabel(next.hours) !== timeLabel(s.hours)) {
    out.push(`เวลาทำการเป็น ${daysLabel(next.hours.days)} ${timeLabel(next.hours)}`);
  }
  if (next.lateThreshold !== s.lateThreshold) out.push(`เกณฑ์สายเป็น ${next.lateThreshold} นาที`);
  return out;
}

/** Applies an action to the list; the API does the same on the server. */
export function applySiteAction(list: SiteInfo[], siteId: string, a: SiteAction, by: string, today: string, people: ManagerCandidate[]): SiteInfo[] {
  if (a.type === "create") {
    return [...list, { id: a.id, ...fromDraft(a.draft), managers: [], history: [{ at: today, by, text: "เพิ่มสาขา" }] }];
  }
  const name = (code: string) => people.find((p) => p.code === code)?.name ?? code;
  return list.map((s) => {
    if (s.id !== siteId) return s;
    const log = (text: string) => [...s.history, { at: today, by, text }];
    switch (a.type) {
      case "save": {
        const c = changes(s, a.draft);
        return { ...s, ...fromDraft(a.draft), history: c.length ? log(`แก้${c.join(", ")}`) : s.history };
      }
      case "addManager": {
        const p = people.find((x) => x.code === a.code);
        return { ...s, managers: [...s.managers, a.code], history: log(`เพิ่ม${name(a.code)}เข้าทีมผู้บริหาร${p && !p.hasAccount ? " และส่งอีเมลตั้งรหัสผ่าน" : ""}`) };
      }
      case "removeManager":
        return { ...s, managers: s.managers.filter((c) => c !== a.code), history: log(`เอา${name(a.code)}ออกจากทีมผู้บริหาร`) };
      case "close":
        return { ...s, closed: { at: today, by }, history: log("ปิดสาขา ยกเลิกเครื่อง Station ทั้งหมด") };
      case "reopen":
        return { ...s, closed: undefined, history: log("เปิดสาขากลับ") };
    }
  });
}

/** Toast after an action. */
export function siteMessage(a: SiteAction, site: SiteInfo | undefined, people: ManagerCandidate[]) {
  const p = (code: string) => people.find((x) => x.code === code);
  switch (a.type) {
    case "create": return `เพิ่ม${a.draft.name.trim()}แล้ว เพิ่มทีมผู้บริหารต่อได้เลย`;
    case "save": return `บันทึกข้อมูล${site?.name ?? "สาขา"}แล้ว`;
    case "addManager": {
      const x = p(a.code);
      return x && !x.hasAccount
        ? `เพิ่ม${x.name}เข้าทีมแล้ว ส่งอีเมลตั้งรหัสผ่านไปที่ ${x.email} แล้ว`
        : `เพิ่ม${x?.name ?? a.code}เข้าทีม${site?.name ?? ""}แล้ว`;
    }
    case "removeManager": return `เอา${p(a.code)?.name ?? a.code}ออกจากทีมแล้ว`;
    case "close": return `ปิด${site?.name ?? "สาขา"}แล้ว ยกเลิกเครื่อง Station แล้ว`;
    case "reopen": return `เปิด${site?.name ?? "สาขา"}กลับแล้ว ตั้งค่าเครื่อง Station ใหม่ได้ที่เมนูเครื่อง Station`;
  }
}
