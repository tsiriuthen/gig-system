"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { PlusIcon, RefreshIcon, SearchIcon, UserMinusIcon } from "../shell/icons";
import { IconButton } from "../shell/IconButton";
import type { NavKey, Role } from "../shell/nav";
import { thaiDate } from "../dashboard/thaiDate";
import { useApiAction } from "../shell/useApiAction";
import { mapsUrl } from "../offsite/types";
import { HOURS_LABELS, ShiftFields } from "../employees/ShiftFields";
import { EmployeeHistory } from "../employees/EmployeeInfo";
import { daysLabel, overnight, timeLabel, type Employee } from "../employees/types";
import { applySiteAction, siteMessage, type SiteAction } from "./actions";
import {
  DEFAULT_LATE, activeStaff, hasErrors, locationText, parseLocation, siteErrors,
  type ManagerCandidate, type SiteDraft, type SiteInfo,
} from "./types";

export type SiteMode = "view" | "edit" | "new";
export type SiteConfirm = "close" | { remove: string };
export type SiteShow = "open" | "closed" | "all";

/** What the API answers after an action: the site as saved, and who can now join a team. */
export interface SiteSaved {
  site: SiteInfo;
  stationCount: number;
  candidates: ManagerCandidate[];
}

export interface SitesScreenProps {
  role: Role;
  userName: string;
  /** For the site picker in the top bar. */
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  siteInfos: SiteInfo[];
  employees: Employee[];
  candidates: ManagerCandidate[];
  stationCounts: Record<string, number>;
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  initialSelected?: string;
  initialQuery?: string;
  initialShow?: SiteShow;
  initialMode?: SiteMode;
  initialDraft?: Partial<SiteDraft>;
  initialConfirm?: SiteConfirm;
  initialAddingManager?: boolean;
  showErrors?: boolean;
  /** Stories: the failure message an action showed. */
  initialError?: string;
  /** A promise means the API does it; otherwise the action applies here (stories). */
  onAction?: (siteId: string, action: SiteAction) => void | Promise<SiteSaved>;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

const EMPTY: SiteDraft = {
  name: "", address: "", locationText: "", lateThreshold: DEFAULT_LATE,
  hours: { days: [0, 1, 2, 3, 4, 5, 6], start: "10:00", end: "22:00" },
};

const toDraft = (s: SiteInfo): SiteDraft => ({
  name: s.name, address: s.address ?? "", locationText: locationText(s.location), hours: s.hours, lateThreshold: s.lateThreshold,
});

const card = "rounded-box border border-base-300 bg-base-100";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** A new id; the API assigns the real one. */
const newId = (taken: string[]) => {
  let i = taken.length + 1;
  while (taken.includes(`site-${i}`)) i++;
  return `site-${i}`;
};

/** Sites (layout B): the list on the left, the chosen site on the right (sites.md). HR and admins only (R12-Q4). */
export function SitesScreen({
  role, userName, sites, siteId, today, siteInfos, employees, candidates, stationCounts, badges = {}, state = "ready",
  initialSelected, initialQuery = "", initialShow = "all", initialMode = "view", initialDraft, initialConfirm, initialAddingManager = false, showErrors = false,
  initialError, onAction, onSiteChange, onRetry, onSignOut,
}: SitesScreenProps) {
  const [list, setList] = useState(siteInfos);
  const [stations, setStations] = useState(stationCounts);
  const [people, setPeople] = useState(candidates);
  const [selected, setSelected] = useState(initialSelected ?? (siteId !== "all" ? siteId : siteInfos[0]?.id));
  // Data loaded by the page after the first render replaces what is shown.
  const [given, setGiven] = useState({ siteInfos, stationCounts, candidates });
  if (given.siteInfos !== siteInfos || given.stationCounts !== stationCounts || given.candidates !== candidates) {
    setGiven({ siteInfos, stationCounts, candidates });
    setList(siteInfos);
    setStations(stationCounts);
    setPeople(candidates);
    if (!selected) setSelected(siteId !== "all" ? siteId : [...siteInfos].sort((a, b) => a.name.localeCompare(b.name, "th"))[0]?.id);
  }
  const { busy, failure, track } = useApiAction(initialError);
  const [mode, setMode] = useState<SiteMode>(initialMode);
  const [draft, setDraft] = useState<SiteDraft>(
    initialMode === "new" ? { ...EMPTY, ...initialDraft } : { ...(siteInfos.find((s) => s.id === selected) ? toDraft(siteInfos.find((s) => s.id === selected)!) : EMPTY), ...initialDraft },
  );
  const [tried, setTried] = useState(showErrors);
  const [confirm, setConfirm] = useState<SiteConfirm | undefined>(initialConfirm);
  const [adding, setAdding] = useState(initialAddingManager);
  const [pick, setPick] = useState("");
  const [toast, setToast] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [show, setShow] = useState<SiteShow>(initialShow);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const site = list.find((s) => s.id === selected);
  const q = query.trim().toLowerCase();
  // Open sites first, then by name; search by name or address (for 100+ sites).
  const ordered = [...list]
    .filter((s) => show === "all" || (show === "closed") === !!s.closed)
    .filter((s) => !q || s.name.toLowerCase().includes(q) || (s.address ?? "").toLowerCase().includes(q))
    .sort((a, b) => Number(!!a.closed) - Number(!!b.closed) || a.name.localeCompare(b.name, "th"));
  const openCount = list.filter((s) => !s.closed).length;
  const staffOf = (id: string) => activeStaff(id, employees, today);
  const person = (code: string) => people.find((c) => c.code === code);

  /** Resolves with the site's id once done (a new site's comes from the API), or undefined when it failed. */
  const run = async (id: string, a: SiteAction): Promise<string | undefined> => {
    const pending = onAction?.(id, a);
    if (pending) {
      const r = await track(pending);
      if (!r) return undefined;
      const s = r.site;
      setList((l) => (l.some((x) => x.id === s.id) ? l.map((x) => (x.id === s.id ? s : x)) : [...l, s]));
      setStations((n) => ({ ...n, [s.id]: r.stationCount }));
      setPeople(r.candidates);
      setToast(siteMessage(a, s, people));
      setConfirm(undefined);
      return s.id;
    }
    setList((l) => applySiteAction(l, id, a, userName, today, people));
    if (a.type === "close") setStations((s) => ({ ...s, [id]: 0 }));
    setToast(siteMessage(a, list.find((s) => s.id === id), people));
    setConfirm(undefined);
    return id;
  };

  const choose = (id: string) => {
    setSelected(id);
    setMode("view");
    setConfirm(undefined);
    setAdding(false);
    setTried(false);
  };
  const startEdit = () => { if (site) { setDraft(toDraft(site)); setTried(false); setMode("edit"); } };
  const startNew = () => { setDraft(EMPTY); setTried(false); setConfirm(undefined); setAdding(false); setMode("new"); };

  const others = list.filter((s) => mode === "new" || s.id !== selected);
  const errors = siteErrors(draft, others);
  const shown = tried ? errors : { name: "", location: "", days: "", time: "", late: "" };
  const parsed = parseLocation(draft.locationText);

  const submit = async () => {
    setTried(true);
    if (hasErrors(errors)) return;
    // The form stays open when the API refuses it.
    if (mode === "new") {
      const id = newId(list.map((s) => s.id));
      const saved = await run(id, { type: "create", id, draft });
      if (!saved) return;
      setSelected(saved);
      setAdding(true);
    } else if (site) {
      if (!(await run(site.id, { type: "save", draft }))) return;
    }
    setMode("view");
  };

  const form = (
    <form noValidate aria-label={mode === "new" ? "เพิ่มสาขา" : "แก้ไขข้อมูลสาขา"} className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">ชื่อสาขา <span className="text-red-700" aria-hidden="true">*</span></span>
        <input className={`input input-sm w-full ${shown.name ? "input-error" : ""}`} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="เช่น สาขาบางนา" />
        {shown.name && <span className="mt-1 block text-red-700">{shown.name}</span>}
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">ที่อยู่</span>
        <textarea className="textarea textarea-sm w-full" rows={2} value={draft.address ?? ""} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">พิกัด <span className="text-red-700" aria-hidden="true">*</span></span>
        <input
          className={`input input-sm w-full ${shown.location ? "input-error" : ""}`}
          value={draft.locationText}
          onChange={(e) => setDraft({ ...draft, locationText: e.target.value })}
          placeholder="วางลิงก์ Google Maps หรือพิมพ์ 13.7456, 100.5340"
        />
        {shown.location ? (
          <span className="mt-1 block text-red-700">{shown.location}</span>
        ) : parsed ? (
          <span className="mt-1 flex items-center gap-2 text-muted">
            อ่านได้ <span className="tabular-nums text-base-content">{parsed.lat}, {parsed.lng}</span>
            <a href={mapsUrl(parsed)} target="_blank" rel="noreferrer" className="link link-primary">เปิดดูใน Google Maps</a>
          </span>
        ) : (
          <span className="mt-1 block text-muted">ใช้คำนวณระยะห่างในคำขอนอกสถานที่</span>
        )}
      </label>
      <div className="rounded-box bg-base-200 p-3">
        <p className="mb-2 text-sm font-medium">เวลาทำการ <span className="font-normal text-muted">แสดงอย่างเดียว ไม่บังคับกะ</span></p>
        <ShiftFields value={draft.hours} onChange={(hours) => setDraft({ ...draft, hours })} errors={{ days: shown.days, time: shown.time }} labels={HOURS_LABELS} />
      </div>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">เกณฑ์สาย <span className="text-red-700" aria-hidden="true">*</span></span>
        <span className="flex items-center gap-2">
          <input
            type="number" min={0} max={60} inputMode="numeric"
            className={`input input-sm w-24 ${shown.late ? "input-error" : ""}`}
            value={Number.isNaN(draft.lateThreshold) ? "" : draft.lateThreshold}
            onChange={(e) => setDraft({ ...draft, lateThreshold: e.target.value === "" ? NaN : Number(e.target.value) })}
          />
          <span className="text-muted">นาที เข้างานช้ากว่ากะเกินนี้นับว่าสาย</span>
        </span>
        {shown.late && <span className="mt-1 block text-red-700">{shown.late}</span>}
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode("view"); setTried(false); }}>ยกเลิก</button>
        <button type="submit" className="btn btn-primary btn-sm">{mode === "new" ? "เพิ่มสาขา" : "บันทึก"}</button>
      </div>
    </form>
  );

  const detail = site && (() => {
    const staff = staffOf(site.id);
    const team = site.managers;
    const free = people.filter((c) => !team.includes(c.code));
    const removing = confirm && typeof confirm === "object" ? confirm.remove : undefined;
    const lastOne = !site.closed && team.length === 1;
    return (
      <div className="space-y-5">
        <section className={`${card} px-6 py-5`}>
          <div className="mb-2 flex items-center gap-2">
            <h2 className="mr-auto text-lg font-semibold">{site.name}</h2>
            {site.closed && <span className="badge badge-sm border-base-300 bg-base-200 text-muted">ปิดแล้ว</span>}
            {mode === "view" && <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={startEdit}>แก้ไข</button>}
          </div>
          {mode === "edit" ? form : (
            <dl>
              <Row label="ที่อยู่">{site.address || <span className="text-muted">–</span>}</Row>
              <Row label="พิกัด">
                {site.location ? (
                  <><span className="tabular-nums">{site.location.lat}, {site.location.lng}</span> <a href={mapsUrl(site.location)} target="_blank" rel="noreferrer" className="link link-primary ml-1">เปิดใน Google Maps</a></>
                ) : <span className="text-red-700">ยังไม่มีพิกัด คำขอนอกสถานที่จะไม่แสดงระยะห่าง</span>}
              </Row>
              <Row label="เวลาทำการ">
                {daysLabel(site.hours.days)} <span className="tabular-nums">{timeLabel(site.hours)}</span>
                {overnight(site.hours) && <span className="text-muted"> ปิดวันถัดไป</span>}
              </Row>
              <Row label="เกณฑ์สาย">{site.lateThreshold} นาที</Row>
              <Row label="พนักงาน">
                {staff.length} คน <span className="text-muted">ทำงานอยู่ รอเริ่มงาน หรือพักงาน</span>
              </Row>
              <Row label="เครื่อง Station">{stations[site.id] ?? 0} เครื่อง</Row>
            </dl>
          )}
        </section>

        <section className={`${card} px-6 py-5`} aria-label="ทีมผู้บริหาร">
          <div className="mb-3 flex items-center gap-2">
            <h3 className="mr-auto font-semibold">ทีมผู้บริหาร</h3>
            {!adding && !site.closed && (
              <button type="button" className="btn btn-outline btn-primary btn-sm gap-1" onClick={() => { setAdding(true); setPick(""); }}>
                <PlusIcon className="size-4" />เพิ่มผู้บริหาร
              </button>
            )}
          </div>
          {team.length === 0 && (
            <div role="alert" className="mb-3 rounded-box bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {site.closed ? "สาขานี้ปิดแล้ว ไม่มีผู้บริหาร" : "ยังไม่มีผู้บริหาร ใบสมัครและคำขอของสาขานี้มีแค่ HR ที่อนุมัติได้"}
            </div>
          )}
          {adding && (
            <form
              aria-label="เพิ่มผู้บริหาร"
              className="mb-3 flex flex-wrap items-end gap-2 rounded-box border border-base-300 p-3"
              onSubmit={(ev) => { ev.preventDefault(); if (pick) void run(site.id, { type: "addManager", code: pick }).then((ok) => { if (ok) { setAdding(false); setPick(""); } }); }}
            >
              <label className="block min-w-64 flex-1 text-sm">
                <span className="mb-1 block">เลือกจากพนักงานประจำ</span>
                <select className="select select-sm w-full" value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="">เลือกพนักงาน</option>
                  {free.map((c) => <option key={c.code} value={c.code}>{c.name} · {c.code}{c.hasAccount ? "" : " (ยังไม่มีบัญชี)"}</option>)}
                </select>
              </label>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(false)}>ยกเลิก</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={!pick}>เพิ่ม</button>
              {pick && !person(pick)?.hasAccount && (
                <p className="w-full text-xs text-muted">ยังไม่มีบัญชี backoffice ระบบจะส่งอีเมลให้ตั้งรหัสผ่านไปที่ {person(pick)?.email}</p>
              )}
            </form>
          )}
          {team.length > 0 && (
            <ul className="divide-y divide-base-300 text-sm">
              {team.map((code) => {
                const p = person(code);
                return (
                  <li key={code} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{p?.name ?? code}</p>
                      <p className="text-xs text-muted">{code}{p ? ` · ${p.email}` : ""}{p && !p.hasAccount ? " · รอตั้งรหัสผ่าน" : ""}</p>
                    </div>
                    {removing === code ? (
                      <div className="flex items-center gap-1">
                        <span className="text-xs">เอาออกจากทีม?</span>
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setConfirm(undefined)}>ไม่</button>
                        <button type="button" className="btn btn-xs border-0 bg-red-600 text-white hover:bg-red-700" onClick={() => run(site.id, { type: "removeManager", code })}>เอาออก</button>
                      </div>
                    ) : lastOne ? (
                      <span className="text-xs text-muted">คนสุดท้าย เพิ่มคนใหม่ก่อนจึงเอาออกได้</span>
                    ) : (
                      <IconButton label="เอาออกจากทีม" icon={UserMinusIcon} tone="danger" onClick={() => setConfirm({ remove: code })} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={`${card} px-6 py-5`} aria-label={site.closed ? "เปิดสาขากลับ" : "ปิดสาขา"}>
          {site.closed ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="mr-auto text-sm">ปิดเมื่อ {thaiDate(site.closed.at)} โดย {site.closed.by} ข้อมูลเดิมยังอยู่ในรายงาน</p>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => run(site.id, { type: "reopen" })}>เปิดสาขากลับ</button>
            </div>
          ) : confirm === "close" ? (
            <div role="alert" className="space-y-3 rounded-box bg-red-50 p-4 text-sm text-red-900">
              <p className="font-semibold">ปิด{site.name}?</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>เครื่อง Station {stations[site.id] ?? 0} เครื่องถูกยกเลิก ต้องตั้งค่าใหม่ถ้าเปิดกลับ</li>
                <li>สาขานี้ไม่ขึ้นให้เลือกตอนรับพนักงานหรือจ้างซ้ำ</li>
                <li>ข้อมูลเดิมยังอยู่ในรายงานและรายการลงเวลา เปิดกลับได้</li>
              </ul>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(undefined)}>ยกเลิก</button>
                <button type="button" className="btn btn-sm border-0 bg-red-600 text-white hover:bg-red-700" onClick={() => run(site.id, { type: "close" })}>ปิดสาขา</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <div className="mr-auto text-sm">
                <p className="font-medium">ปิดสาขา</p>
                <p className="text-muted">
                  {staff.length > 0
                    ? `ยังมีพนักงาน ${staff.length} คนที่ทำงานอยู่ รอเริ่มงาน หรือพักงาน ย้ายหรือปิดบัญชีให้หมดก่อน`
                    : "ไม่มีพนักงานที่ทำงานอยู่แล้ว ปิดได้"}
                </p>
              </div>
              <button type="button" className="btn btn-outline btn-sm border-red-300 text-red-700" disabled={staff.length > 0} onClick={() => setConfirm("close")}>ปิดสาขา</button>
            </div>
          )}
        </section>

        <section className={`${card} px-6 py-5`}>
          <h3 className="mb-4 font-semibold">ประวัติ</h3>
          <EmployeeHistory employee={site} />
        </section>
      </div>
    );
  })();

  return (
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="sites"
        title="สถานที่"
        headerAside={state === "ready" && mode !== "new" && (
          <button type="button" className="btn btn-primary btn-sm gap-1" onClick={startNew}><PlusIcon className="size-4" />เพิ่มสาขา</button>
        )}
        badges={badges}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className={`flex flex-col items-center gap-4 ${card} px-6 py-16 text-center`}>
            <p className="font-semibold">โหลดข้อมูลสถานที่ไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}><RefreshIcon className="size-4" />ลองอีกครั้ง</button>
          </div>
        ) : state === "loading" ? (
          <div className="grid grid-cols-[16rem_minmax(0,1fr)] gap-6" aria-busy="true">
            <div className="skeleton h-72" />
            <div className="skeleton h-[30rem]" />
          </div>
        ) : list.length === 0 && mode !== "new" ? (
          <div className={`${card} px-6 py-16 text-center`}>
            <p className="font-semibold">ยังไม่มีสาขา</p>
            <p className="mt-1 text-sm text-muted">เพิ่มสาขาแรกเพื่อเริ่มรับพนักงานและตั้งค่าเครื่อง Station</p>
            <button type="button" className="btn btn-primary btn-sm mt-4 gap-1" onClick={startNew}><PlusIcon className="size-4" />เพิ่มสาขา</button>
          </div>
        ) : (
          <div className="grid grid-cols-[16rem_minmax(0,1fr)] items-start gap-6">
            <div className="sticky top-0 space-y-3">
              <label className="input input-sm w-full">
                <SearchIcon className="size-4 text-muted" />
                <input type="search" aria-label="ค้นหาสาขา" placeholder="ค้นหาชื่อหรือที่อยู่" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <label className="select select-sm w-full">
                <span className="label">สถานะ</span>
                <select aria-label="สถานะสาขา" value={show} onChange={(e) => setShow(e.target.value as SiteShow)}>
                  <option value="all">ทั้งหมด ({list.length})</option>
                  <option value="open">เปิดอยู่ ({openCount})</option>
                  <option value="closed">ปิดแล้ว ({list.length - openCount})</option>
                </select>
              </label>
              <p className="text-xs text-muted" aria-live="polite">{ordered.length === list.length ? `${list.length} สาขา` : `พบ ${ordered.length} จาก ${list.length} สาขา`}</p>
              <nav aria-label="รายการสาขา" className="max-h-160 space-y-2 overflow-y-auto pr-1">
                {ordered.length === 0 && (
                  <div className="rounded-box border border-dashed border-base-300 px-4 py-6 text-center text-sm text-muted">
                    ไม่พบสาขา{q ? `ที่ตรงกับ "${query}"` : ""}
                    <button type="button" className="btn btn-ghost btn-xs mt-2 block w-full text-primary" onClick={() => { setQuery(""); setShow("all"); }}>ล้างตัวกรอง</button>
                  </div>
                )}
                {ordered.map((s) => {
                  const on = mode !== "new" && s.id === selected;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-current={on ? "true" : undefined}
                      className={`block w-full rounded-box border px-4 py-3 text-left transition-colors ${on ? "border-primary bg-blue-50" : "border-base-300 bg-base-100 hover:bg-base-200"} ${s.closed ? "opacity-60" : ""}`}
                      onClick={() => choose(s.id)}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        {s.name}
                        {s.closed && <span className="badge badge-xs border-base-300 bg-base-200 font-normal text-muted">ปิดแล้ว</span>}
                      </span>
                      <span className="block text-xs text-muted">
                        พนักงาน {staffOf(s.id).length} · ผู้บริหาร {s.managers.length}
                        {!s.closed && s.managers.length === 0 && <span className="text-amber-700"> · ยังไม่มีผู้บริหาร</span>}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
            {mode === "new" ? (
              <section className={`${card} px-6 py-5`}>
                <h2 className="mb-4 text-lg font-semibold">เพิ่มสาขา</h2>
                {form}
              </section>
            ) : detail ?? (
              <p className={`${card} px-6 py-16 text-center text-sm text-muted`}>เลือกสาขาทางซ้าย</p>
            )}
          </div>
        )}
      </AppShell>

      {(toast || failure) && (
        <div className="toast toast-start absolute z-50">
          {failure ? (
            <div role="alert" className="alert alert-error text-sm shadow-lg">{failure}</div>
          ) : (
            <div role="status" className="alert alert-success text-sm shadow-lg">{toast}</div>
          )}
        </div>
      )}
    </div>
  );
}
