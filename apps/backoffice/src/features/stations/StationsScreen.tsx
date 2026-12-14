"use client";

import { useEffect, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { ConfirmDialog } from "../shell/ConfirmDialog";
import { BanIcon, PencilIcon, PlusIcon, RefreshIcon, SearchIcon, TrashIcon, XIcon } from "../shell/icons";
import { IconButton } from "../shell/IconButton";
import { Pagination } from "../shell/Pagination";
import type { NavKey, Role } from "../shell/nav";
import { addDays, thaiShortDate } from "../dashboard/thaiDate";
import type { SiteInfo } from "../sites/types";
import { applyStationAction, stationMessage, type StationAction } from "./actions";
import { AddStationDialog, CodeDialog, type ShownCode, type StationDraft } from "./StationDialog";
import {
  STATION_STATUS, agoLabel, makeCode as randomCode, openAt, stationErrors, stationStatus,
  type Station, type StationStatus,
} from "./types";

export type StationTab = "all" | "offline" | "pending" | "revoked";

const TAB_LABEL: Record<StationTab, string> = { all: "ทั้งหมด", offline: "ออฟไลน์", pending: "รอลงทะเบียน", revoked: "ยกเลิกแล้ว" };
const TABS: StationTab[] = ["all", "offline", "pending", "revoked"];

const inTab = (t: StationTab, status: StationStatus) =>
  t === "all" ? status !== "revoked" : t === "pending" ? status === "pending" || status === "expired" : status === t;

export interface StationsScreenProps {
  role: Role;
  userName: string;
  sites: Site[];
  siteId: SiteSelection;
  /** Local "YYYY-MM-DDTHH:mm". */
  now: string;
  siteInfos: SiteInfo[];
  stations: Station[];
  /** Where the code is entered, shown in the instructions. */
  setupUrl: string;
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  initialTab?: StationTab;
  initialQuery?: string;
  initialAdding?: boolean;
  initialDraft?: Partial<StationDraft>;
  initialCode?: ShownCode;
  initialRename?: { id: string; name: string };
  initialRevoke?: string;
  showErrors?: boolean;
  /** Stories pass a fixed code; with the API, the code comes back from onAction. */
  makeCode?: () => string;
  /** An error from the last action, shown as a toast (stories). */
  initialError?: string;
  /**
   * Does the action. Returning a promise means the API does it: the screen waits, shows the
   * code it returns, and leaves the list to the `stations` prop. A rejected promise's message
   * is shown as an error. Returning nothing changes the list here (stories).
   */
  onAction?: (stationId: string, action: StationAction) => void | Promise<{ stationId: string; code?: string }>;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

const card = "rounded-box border border-base-300 bg-base-100";

/** Offline while the site is open: the menu badge counts these (R13-Q4, team inference). */
export const offlineNow = (stations: Station[], siteInfos: SiteInfo[], now: string) =>
  stations.filter((s) => {
    const site = siteInfos.find((i) => i.id === s.siteId);
    return stationStatus(s, now) === "offline" && !!site && !site.closed && openAt(site.hours, now);
  }).length;

/** New id; the API assigns the real one. */
const newId = (list: Station[]) => {
  let i = list.length + 1;
  while (list.some((s) => s.id === `st${i}`)) i++;
  return `st${i}`;
};

/** Stations (layout A): every device of every site in one table (stations.md). HR and admins only. */
export function StationsScreen({
  role, userName, sites, siteId, now, siteInfos, stations, setupUrl, badges = {}, state = "ready",
  initialTab = "all", initialQuery = "", initialAdding = false, initialDraft, initialCode, initialRename, initialRevoke, showErrors = false,
  makeCode = randomCode, initialError = "", onAction, onSiteChange, onRetry, onSignOut,
}: StationsScreenProps) {
  const [list, setList] = useState(stations);
  // New stations from the page (after reloading from the API) replace the list.
  const [given, setGiven] = useState(stations);
  if (given !== stations) {
    setGiven(stations);
    setList(stations);
  }
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(initialError);
  const [tab, setTab] = useState<StationTab>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [adding, setAdding] = useState(initialAdding);
  const [code, setCode] = useState<ShownCode | undefined>(initialCode);
  const [rename, setRename] = useState(initialRename);
  const [renameTried, setRenameTried] = useState(showErrors && !!initialRename);
  const [revoke, setRevoke] = useState(initialRevoke);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!failure) return;
    const t = setTimeout(() => setFailure(""), 6000);
    return () => clearTimeout(t);
  }, [failure]);

  const today = now.slice(0, 10);
  const info = (id: string) => siteInfos.find((s) => s.id === id);
  const siteName = (id: string) => info(id)?.name ?? id;
  const inHours = (s: Station) => { const i = info(s.siteId); return !!i && !i.closed && openAt(i.hours, now); };
  const openSites = siteInfos.filter((s) => !s.closed).sort((a, b) => a.name.localeCompare(b.name, "th"));

  /** Does the action; resolves with the station it was for and its new code, or undefined when it failed. */
  const run = async (id: string, a: StationAction): Promise<{ stationId: string; code?: string } | undefined> => {
    const s = list.find((x) => x.id === id);
    const message = stationMessage(a, s, siteName(a.type === "create" ? a.siteId : s?.siteId ?? ""));
    const pending = onAction?.(id, a);
    if (!pending) {
      setList((l) => applyStationAction(l, id, a, userName, now));
      setToast(message);
      return { stationId: id };
    }
    setBusy(true);
    setFailure("");
    try {
      const done = await pending;
      setToast(message);
      return done;
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  const scoped = list.filter((s) => siteId === "all" || s.siteId === siteId);
  const q = query.trim().toLowerCase();
  const searched = scoped.filter((s) => !q || s.name.toLowerCase().includes(q) || siteName(s.siteId).toLowerCase().includes(q));
  // Problems first: offline in opening hours, then waiting codes, then by site and name.
  const rank = (s: Station) => {
    const st = stationStatus(s, now);
    return st === "offline" && inHours(s) ? 0 : st === "pending" || st === "expired" ? 1 : st === "offline" ? 2 : 3;
  };
  const rows = searched
    .filter((s) => inTab(tab, stationStatus(s, now)))
    .sort((a, b) => rank(a) - rank(b) || siteName(a.siteId).localeCompare(siteName(b.siteId), "th") || a.name.localeCompare(b.name, "th"));
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const shown = rows.slice(from, from + pageSize);
  const count = (t: StationTab) => searched.filter((s) => inTab(t, stationStatus(s, now))).length;

  // Layout A hides sites with no device at all, so list them above the table.
  const bare = openSites.filter((s) => (siteId === "all" || s.id === siteId) && !list.some((x) => x.siteId === s.id && !x.revoked));

  const codeStation = code && list.find((s) => s.id === code.stationId);
  const expiresLabel = (at: string) => {
    const d = at.slice(0, 10);
    const day = d === today ? "วันนี้" : d === addDays(today, 1) ? "พรุ่งนี้" : thaiShortDate(d);
    return `${day} ${at.slice(11, 16)}`;
  };

  const create = async (d: StationDraft) => {
    const id = newId(list);
    const done = await run(id, { type: "create", id, siteId: d.siteId, name: d.name });
    if (!done) return;
    setAdding(false);
    setCode({ stationId: done.stationId, code: done.code ?? makeCode() });
  };
  const newCode = async (s: Station) => {
    const done = await run(s.id, { type: "newCode" });
    if (done) setCode({ stationId: s.id, code: done.code ?? makeCode() });
  };

  const revoking = revoke ? list.find((s) => s.id === revoke) : undefined;
  const leftAfter = revoking ? list.filter((s) => s.siteId === revoking.siteId && s.id !== revoking.id && s.registeredAt && !s.revoked).length : 0;

  const renameErrors = rename ? stationErrors({ siteId: list.find((s) => s.id === rename.id)?.siteId ?? "", name: rename.name }, list.filter((s) => s.id !== rename.id)) : undefined;
  const saveRename = async () => {
    setRenameTried(true);
    if (!rename || renameErrors?.name) return;
    if (!(await run(rename.id, { type: "rename", name: rename.name }))) return;
    setRename(undefined);
    setRenameTried(false);
  };

  const pill = (s: Station) => {
    const st = stationStatus(s, now);
    const off = st === "offline" && !inHours(s);
    return (
      <span className="flex flex-col items-start gap-0.5">
        <span className={`badge badge-sm border-0 ${off ? "bg-base-200 text-muted" : STATION_STATUS[st].tone}`}>{STATION_STATUS[st].label}</span>
        {off && <span className="text-xs text-muted">นอกเวลาทำการ</span>}
      </span>
    );
  };

  const detail = (s: Station) => {
    const st = stationStatus(s, now);
    if (st === "revoked") return <span className="text-muted">ยกเลิก {thaiShortDate(s.revoked!.at.slice(0, 10))} โดย {s.revoked!.by}</span>;
    if (st === "pending") return <span>รหัสหมดอายุ{expiresLabel(s.codeExpiresAt!)}<span className="block text-xs text-muted">สร้างโดย {s.createdBy}</span></span>;
    if (st === "expired") return <span className="text-muted">รหัสหมดอายุแล้ว ยังไม่ได้ลงทะเบียน</span>;
    return <span>ลงทะเบียน {thaiShortDate(s.registeredAt!.slice(0, 10))}</span>;
  };

  const actions = (s: Station) => {
    const st = stationStatus(s, now);
    if (st === "revoked") return null;
    if (st === "pending" || st === "expired") {
      return (
        <span className="flex justify-end gap-1">
          <IconButton label="สร้างรหัสใหม่" icon={RefreshIcon} tone="primary" onClick={() => newCode(s)} />
          <IconButton label={st === "pending" ? "ยกเลิกรหัส" : "เอาออก"} icon={st === "pending" ? XIcon : TrashIcon} tone="danger" onClick={() => run(s.id, { type: "cancelCode" })} />
        </span>
      );
    }
    return (
      <span className="flex justify-end gap-1">
        <IconButton label="เปลี่ยนชื่อ" icon={PencilIcon} onClick={() => { setRename({ id: s.id, name: s.name }); setRenameTried(false); }} />
        <IconButton label="ยกเลิกเครื่อง" icon={BanIcon} tone="danger" onClick={() => setRevoke(s.id)} />
      </span>
    );
  };

  return (
    // Waiting for the API: nothing can be clicked twice.
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="stations"
        title="เครื่อง Station"
        headerAside={state === "ready" && (
          <button type="button" className="btn btn-primary btn-sm gap-1" onClick={() => setAdding(true)}><PlusIcon className="size-4" />เพิ่มเครื่อง</button>
        )}
        badges={state === "ready" ? { ...badges, stations: offlineNow(list, siteInfos, now) } : badges}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className={`flex flex-col items-center gap-4 ${card} px-6 py-16 text-center`}>
            <p className="font-semibold">โหลดข้อมูลเครื่อง Station ไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}><RefreshIcon className="size-4" />ลองอีกครั้ง</button>
          </div>
        ) : state === "loading" ? (
          <div className="space-y-3" aria-busy="true">
            <div className="skeleton h-10 w-96" />
            <div className="skeleton h-96" />
          </div>
        ) : (
          <div className="space-y-4">
            {bare.length > 0 && (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-box bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <p className="mr-auto">
                  {bare.length === 1 ? `${bare[0].name}ยังไม่มีเครื่อง` : `${bare.length} สาขายังไม่มีเครื่อง: ${bare.slice(0, 3).map((s) => s.name).join(", ")}${bare.length > 3 ? ` และอีก ${bare.length - 3} สาขา` : ""}`}
                  {" "}พนักงานสแกน QR ลงเวลาที่สาขาไม่ได้
                </p>
                {bare.length === 1 && <button type="button" className="btn btn-outline btn-sm border-amber-300 bg-white" onClick={() => setAdding(true)}>เพิ่มเครื่องให้สาขานี้</button>}
              </div>
            )}

            <section className={card}>
              <div className="flex flex-wrap items-center gap-3 px-5 pt-4">
                <label className="input input-sm w-80">
                  <SearchIcon className="size-4 text-muted" />
                  <input type="search" aria-label="ค้นหาเครื่องหรือสาขา" placeholder="ค้นหาชื่อเครื่องหรือสาขา" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
                </label>
                <p className="text-xs text-muted">ออฟไลน์ = ไม่ส่งสัญญาณเกิน 5 นาที ตัวเลขบนเมนูนับเฉพาะเครื่องที่ออฟไลน์ในเวลาทำการ</p>
              </div>

              <div role="tablist" aria-label="สถานะเครื่อง" className="mt-2 flex gap-1 border-b border-base-300 px-3">
                {TABS.map((t) => {
                  const n = count(t);
                  const on = t === tab;
                  return (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${on ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-base-content"}`}
                      onClick={() => { setTab(t); setPage(1); }}
                    >
                      {TAB_LABEL[t]}
                      <span className={`badge badge-sm tabular-nums ${on ? "badge-primary" : t === "offline" && n > 0 ? "border-0 bg-red-100 text-red-800" : "badge-ghost"}`}>{n}</span>
                    </button>
                  );
                })}
              </div>

              {rows.length === 0 ? (
                <div className="px-5 py-14 text-center text-sm text-muted">
                  {q ? (
                    <>
                      <p>ไม่พบเครื่องที่ตรงกับ &quot;{query}&quot;</p>
                      <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setQuery("")}>ล้างการค้นหา</button>
                    </>
                  ) : scoped.length === 0 ? (
                    <>
                      <p className="font-semibold text-base-content">ยังไม่มีเครื่อง Station</p>
                      <p className="mt-1">สร้างรหัสตั้งค่า แล้วกรอกที่เครื่องคอมของสาขา เพื่อให้พนักงานสแกน QR ลงเวลาได้</p>
                      <button type="button" className="btn btn-primary btn-sm mt-4 gap-1" onClick={() => setAdding(true)}><PlusIcon className="size-4" />เพิ่มเครื่อง</button>
                    </>
                  ) : (
                    <p>{tab === "offline" ? "ทุกเครื่องออนไลน์อยู่" : tab === "pending" ? "ไม่มีรหัสที่รอลงทะเบียน" : "ยังไม่มีเครื่องที่ยกเลิก"}</p>
                  )}
                </div>
              ) : (
                <table className="table min-w-[56rem] table-fixed whitespace-nowrap">
                  <colgroup>
                    <col />
                    <col className="w-32" />
                    <col className="w-32" />
                    <col className="w-34" />
                    <col className="w-60" />
                    <col className="w-28" />
                  </colgroup>
                  <thead>
                    <tr className="border-base-300 text-muted">
                      <th>เครื่อง</th>
                      <th>สาขา</th>
                      <th>สถานะ</th>
                      <th>สัญญาณล่าสุด</th>
                      <th>ลงทะเบียน</th>
                      <th><span className="sr-only">จัดการ</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((s) => {
                      const editing = rename?.id === s.id;
                      const err = editing && renameTried ? renameErrors?.name : "";
                      return (
                        <tr key={s.id} className={`border-base-300 ${s.revoked ? "text-muted" : ""}`}>
                          <td className="font-medium">
                            {editing ? (
                              <form noValidate aria-label="เปลี่ยนชื่อเครื่อง" className="flex items-start gap-1" onSubmit={(ev) => { ev.preventDefault(); saveRename(); }}>
                                <span>
                                  <input
                                    autoFocus
                                    aria-label="ชื่อเครื่อง"
                                    className={`input input-xs w-40 ${err ? "input-error" : ""}`}
                                    value={rename.name}
                                    onChange={(e) => setRename({ ...rename, name: e.target.value })}
                                  />
                                  {err && <span className="mt-1 block text-xs font-normal text-red-700">{err}</span>}
                                </span>
                                <button type="submit" className="btn btn-primary btn-xs">บันทึก</button>
                                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setRename(undefined)}>ยกเลิก</button>
                              </form>
                            ) : s.name}
                          </td>
                          <td>{siteName(s.siteId)}</td>
                          <td>{pill(s)}</td>
                          <td className="tabular-nums">{s.lastSeenAt && s.registeredAt ? agoLabel(s.lastSeenAt, now, thaiShortDate) : <span className="text-muted">–</span>}</td>
                          <td className="text-sm">{detail(s)}</td>
                          <td className="text-right">{!editing && actions(s)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {rows.length > 0 && (
                <Pagination
                  from={from}
                  shown={shown.length}
                  total={rows.length}
                  all={q ? scoped.filter((s) => inTab(tab, stationStatus(s, now))).length : undefined}
                  unit="เครื่อง"
                  page={current}
                  pages={pages}
                  pageSize={pageSize}
                  onPage={setPage}
                  onPageSize={(n) => { setPageSize(n); setPage(1); }}
                />
              )}
            </section>
          </div>
        )}
      </AppShell>

      {adding && (
        <AddStationDialog
          sites={openSites}
          stations={list}
          initialDraft={{ siteId: siteId !== "all" ? siteId : bare.length === 1 ? bare[0].id : "", ...initialDraft }}
          showErrors={showErrors && initialAdding}
          onCreate={create}
          onClose={() => setAdding(false)}
        />
      )}

      {code && codeStation && (
        <CodeDialog
          code={code.code}
          station={codeStation}
          siteName={siteName(codeStation.siteId)}
          setupUrl={setupUrl}
          expiresLabel={expiresLabel(codeStation.codeExpiresAt ?? now)}
          onClose={() => setCode(undefined)}
        />
      )}

      {revoking && (
        <ConfirmDialog
          title={`ยกเลิกเครื่อง ${revoking.name} ${siteName(revoking.siteId)}?`}
          consequences={[
            "QR จากเครื่องนี้ใช้ไม่ได้ทันที หน้าจอเครื่องจะขึ้นให้ลงทะเบียนใหม่",
            leftAfter === 0
              ? `${siteName(revoking.siteId)}จะไม่เหลือเครื่อง พนักงานสแกน QR ลงเวลาไม่ได้จนกว่าจะเพิ่มเครื่องใหม่`
              : `${siteName(revoking.siteId)}ยังเหลือ ${leftAfter} เครื่อง`,
            "รายการลงเวลาเดิมจากเครื่องนี้ยังอยู่",
          ]}
          confirmLabel="ยกเลิกเครื่อง"
          onConfirm={async () => { if (await run(revoking.id, { type: "revoke" })) setRevoke(undefined); }}
          onCancel={() => setRevoke(undefined)}
        />
      )}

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
