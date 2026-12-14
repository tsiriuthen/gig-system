"use client";

import type { SiteRate } from "../settings/types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { RefreshIcon, SearchIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import { PAGE_SIZES, Pagination } from "../shell/Pagination";
import { thaiShortDate } from "../dashboard/thaiDate";
import type { PanelMode } from "./ActionPanel";
import { ApplicantDrawer } from "./ApplicantDrawer";
import { actionMessage, applicantBadge, applyAction, visibleTo, type ApplicantAction } from "./actions";
import { APPLICANT_STATUS, DAY_LABELS, TIME_SLOT_LABELS, daysBetween, waitLabel, type Applicant, type ApplicantStatus, type Position } from "./types";

export type ApplicantTab = ApplicantStatus | "all";

const TABS: Record<"hire" | "approve", ApplicantTab[]> = {
  hire: ["reviewing", "awaiting_approval", "hired", "rejected", "all"],
  approve: ["awaiting_approval", "hired", "all"],
};
const tabLabel = (t: ApplicantTab) => (t === "all" ? "ทั้งหมด" : APPLICANT_STATUS[t].label);
const isWaiting = (t: ApplicantTab) => t === "reviewing" || t === "awaiting_approval";

export interface ApplicantsScreenProps {
  role: Role;
  userName: string;
  /** Sites this user may see. A site manager sees only applications sent to these. */
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  applicants: Applicant[];
  positions: Position[];
  rates: SiteRate[];
  managers: Record<string, string>;
  /** Other menu badges; the "ใบสมัคร" badge is counted from `applicants`. */
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  initialTab?: ApplicantTab;
  initialQuery?: string;
  initialPage?: number;
  /** Stories: open this application's drawer. */
  initialOpenId?: string;
  initialMode?: PanelMode;
  showErrors?: boolean;
  /** Called with the action after the list is updated; the API call goes here. */
  onAction?: (id: string, action: ApplicantAction) => void;
  /** Stories: called instead of following the "ดูข้อมูลเต็ม" link. */
  onOpenFull?: (id: string) => void;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

function matches(a: Applicant, q: string) {
  if (!q) return true;
  const hay = `${a.firstName} ${a.lastName} ${a.nickname ?? ""} ${a.phone} ${a.email} ${a.no}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

/** Oldest first while it is waiting on someone; newest first once decided (applicants.md). */
function sortFor(tab: ApplicantTab) {
  return (a: Applicant, b: Applicant) => (isWaiting(tab) ? a.since.localeCompare(b.since) : b.since.localeCompare(a.since));
}

export function ApplicantsScreen({
  role, userName, sites, siteId, today, applicants, positions, rates, managers, badges = {}, state = "ready",
  initialTab, initialQuery = "", initialPage = 1, initialOpenId, initialMode, showErrors,
  onAction, onOpenFull, onSiteChange, onRetry, onSignOut,
}: ApplicantsScreenProps) {
  const tabs = TABS[role === "manager" ? "approve" : "hire"];
  const [list, setList] = useState(applicants);
  const [tab, setTab] = useState<ApplicantTab>(initialTab ?? tabs[0]);
  const [query, setQuery] = useState(initialQuery);
  const [preferred, setPreferred] = useState("all");
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [openId, setOpenId] = useState(initialOpenId);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const visible = useMemo(() => {
    const mine = visibleTo(role, sites.map((s) => s.id), list);
    if (siteId === "all") return mine;
    return mine.filter((a) => (a.employment ? a.employment.siteId === siteId : a.preferredSites.includes(siteId)));
  }, [role, sites, list, siteId]);

  const inTab = (t: ApplicantTab) => visible.filter((a) => t === "all" || a.status === t);
  const rows = useMemo(
    () => visible
      .filter((a) => (tab === "all" || a.status === tab) && (preferred === "all" || a.preferredSites.includes(preferred)) && matches(a, query.trim()))
      .sort(sortFor(tab)),
    [visible, tab, preferred, query],
  );
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const shown = rows.slice(from, from + pageSize);
  const filtered = query.trim() !== "" || preferred !== "all";
  const reset = () => { setQuery(""); setPreferred("all"); setPage(1); };

  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  // Closes by itself once the application leaves what this user may see, e.g. a manager sends it back to HR.
  const open = visible.find((a) => a.id === openId);
  const close = useCallback(() => setOpenId(undefined), []);

  const run = (id: string, action: ApplicantAction) => {
    const ap = list.find((a) => a.id === id);
    if (!ap) return;
    setList((l) => l.map((a) => (a.id === id ? applyAction(a, action, userName, today, sites, positions) : a)));
    setToast(actionMessage(action, ap, managers));
    onAction?.(id, action);
  };

  const showSentTo = tab !== "reviewing";
  const ctx = { role, sites, positions, rates, managers, today };

  return (
    <div className="relative h-full">
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="applicants"
        title="ใบสมัคร"
        badges={{ ...badges, applicants: applicantBadge(role, visibleTo(role, sites.map((s) => s.id), list)) }}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className="flex flex-col items-center gap-4 rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
            <p className="font-semibold">โหลดใบสมัครไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}>
              <RefreshIcon className="size-4" />
              ลองอีกครั้ง
            </button>
          </div>
        ) : state === "loading" ? (
          <div className="flex flex-col gap-4" aria-busy="true">
            <div className="skeleton h-10 w-[32rem]" />
            <div className="skeleton h-[30rem] w-full" />
          </div>
        ) : (
          <section aria-label="รายการใบสมัคร" className="rounded-box border border-base-300 bg-base-100">
            <div className="flex flex-wrap items-center justify-end gap-3 px-5 pt-4 pb-1">
              {filtered && <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={reset}>ล้างตัวกรอง</button>}
              <label className="input input-sm w-80">
                <SearchIcon className="size-4 text-muted" />
                <input
                  type="search"
                  aria-label="ค้นหาชื่อ เบอร์โทร อีเมล หรือเลขที่ใบสมัคร"
                  placeholder="ค้นหาชื่อ เบอร์โทร อีเมล เลขที่ใบสมัคร"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                />
              </label>
              <label className="select select-sm w-60">
                <span className="label">สะดวกที่</span>
                <select aria-label="สถานที่ที่ผู้สมัครสะดวก" value={preferred} onChange={(e) => { setPreferred(e.target.value); setPage(1); }}>
                  <option value="all">ทุกสถานที่</option>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            </div>

            <div role="tablist" aria-label="สถานะใบสมัคร" className="flex gap-1 border-b border-base-300 px-3 pt-2">
              {tabs.map((t) => {
                const n = inTab(t).length;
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
                    {tabLabel(t)}
                    <span className={`badge badge-sm tabular-nums ${on ? "badge-primary" : "badge-ghost"}`}>{n}</span>
                  </button>
                );
              })}
            </div>

            {rows.length === 0 ? (
              <div className="px-5 py-14 text-center text-sm text-muted">
                {filtered ? (
                  <>
                    <p>ไม่พบใบสมัครที่ตรงกับการค้นหา</p>
                    <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={reset}>ล้างการค้นหา</button>
                  </>
                ) : (
                  <p>{tab === "all" ? "ยังไม่มีใบสมัคร" : `ไม่มีใบสมัครที่${tabLabel(tab)}`}</p>
                )}
              </div>
            ) : (
              <table className="table min-w-[62rem] table-fixed whitespace-nowrap">
                <colgroup>
                  <col className="w-32" />
                  <col className="w-64" />
                  <col className="w-36" />
                  <col />
                  {showSentTo && <col className="w-30" />}
                  <col className="w-24" />
                  <col className="w-40" />
                </colgroup>
                <thead>
                  <tr className="border-base-300 text-muted">
                    <th>เลขที่</th>
                    <th>ผู้สมัคร</th>
                    <th>สถานที่ที่สะดวก</th>
                    <th>วันและเวลาที่สะดวก</th>
                    {showSentTo && <th>ส่งให้สาขา</th>}
                    <th>สมัครเมื่อ</th>
                    {isWaiting(tab) ? <th aria-sort="descending">รอ <span aria-hidden="true" className="font-normal">↓</span></th> : <th>สถานะ</th>}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((a) => {
                    const wait = daysBetween(a.since, today);
                    return (
                      <tr
                        key={a.id}
                        className={`cursor-pointer border-base-300 hover:bg-base-200 ${a.id === openId ? "bg-primary/5" : ""}`}
                        onClick={() => setOpenId(a.id)}
                      >
                        <td className="text-xs text-muted tabular-nums">{a.no}</td>
                        <td>
                          <button type="button" className="text-left font-medium hover:underline" onClick={(e) => { e.stopPropagation(); setOpenId(a.id); }}>
                            {a.firstName} {a.lastName}
                            {a.nickname && <span className="font-normal text-muted"> ({a.nickname})</span>}
                          </button>
                          <div className="text-xs text-muted tabular-nums">{a.phone}</div>
                        </td>
                        <td>
                          {siteName(a.preferredSites[0])}
                          {a.preferredSites.length > 1 && <span className="text-muted"> +{a.preferredSites.length - 1}</span>}
                        </td>
                        <td className="text-sm">
                          {a.days.map((d) => DAY_LABELS[d]).join(" ")}
                          <div className="text-xs text-muted">{a.times.map((t) => TIME_SLOT_LABELS[t]).join(", ")}</div>
                        </td>
                        {showSentTo && <td>{a.employment ? siteName(a.employment.siteId) : <span className="text-muted">–</span>}</td>}
                        <td className="tabular-nums">{thaiShortDate(a.appliedAt)}</td>
                        {isWaiting(tab) ? (
                          <td className={`tabular-nums ${wait >= 3 ? "font-semibold text-amber-700" : ""}`}>
                            {waitLabel(wait)}
                            {a.returned && a.status === "reviewing" && <span className="badge badge-sm ml-2 border-0 bg-amber-100 font-semibold text-amber-900">ถูกส่งกลับ</span>}
                          </td>
                        ) : (
                          <td><span className={`badge ${APPLICANT_STATUS[a.status].tone} border-0 font-semibold`}>{APPLICANT_STATUS[a.status].label}</span></td>
                        )}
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
                all={filtered ? inTab(tab).length : undefined}
                unit="ใบ"
                page={current}
                pages={pages}
                pageSize={pageSize}
                onPage={setPage}
                onPageSize={(n) => { setPageSize(n); setPage(1); }}
              />
            )}
          </section>
        )}
      </AppShell>

      {open && (
        <ApplicantDrawer
          applicant={open}
          sites={sites}
          ctx={ctx}
          fullHref={`/applicants/${open.id}`}
          onOpenFull={onOpenFull}
          onClose={close}
          initialMode={open.id === initialOpenId ? initialMode : undefined}
          showErrors={open.id === initialOpenId ? showErrors : undefined}
          handlers={{
            onSend: (e) => run(open.id, { type: "send", employment: e }),
            onWithdraw: () => run(open.id, { type: "withdraw" }),
            onApprove: () => run(open.id, { type: "approve", employeeCode: `EMP-0${150 + list.indexOf(open)}` }),
            onReturn: (r) => run(open.id, { type: "return", reason: r }),
            onReject: (r) => run(open.id, { type: "reject", reason: r }),
          }}
        />
      )}

      {toast && (
        <div className="toast toast-start absolute z-50">
          <div role="status" className="alert alert-success text-sm shadow-lg">{toast}</div>
        </div>
      )}
    </div>
  );
}
