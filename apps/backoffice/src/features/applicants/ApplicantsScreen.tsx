"use client";

import type { SiteRate } from "../settings/types";
import { useCallback } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { RefreshIcon, SearchIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import { Pagination } from "../shell/Pagination";
import { thaiShortDate } from "../dashboard/thaiDate";
import type { PanelMode } from "./ActionPanel";
import { ApplicantDrawer } from "./ApplicantDrawer";
import type { ApplicantAction, Notice } from "./actions";
import type { ApplicantQuery, ApplicantTab } from "./api";
import { NoticeToast } from "./Notice";
import { APPLICANT_STATUS, DAY_LABELS, TIME_SLOT_LABELS, daysBetween, waitLabel, type Applicant, type Position } from "./types";

export type { ApplicantQuery, ApplicantTab };

const TABS: Record<"hire" | "approve", ApplicantTab[]> = {
  hire: ["reviewing", "awaiting_approval", "hired", "rejected", "all"],
  approve: ["awaiting_approval", "hired", "all"],
};
const tabLabel = (t: ApplicantTab) => (t === "all" ? "ทั้งหมด" : APPLICANT_STATUS[t].label);
const isWaiting = (t: ApplicantTab) => t === "reviewing" || t === "awaiting_approval";

/** The first tab for a role: HR's pile, or the manager's (applicants.md). */
export const firstTab = (role: Role): ApplicantTab => TABS[role === "manager" ? "approve" : "hire"][0];

export interface ApplicantsScreenProps {
  role: Role;
  userName: string;
  /** Sites this user may see. A site manager sees only applications sent to these. */
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  /** This page of the tab, already searched, filtered and sorted. */
  rows: Applicant[];
  /** Rows in the tab with the search and filter, across every page. */
  total: number;
  /** Per tab, with the same search and filter. */
  counts: Partial<Record<ApplicantTab, number>>;
  query: ApplicantQuery;
  onQueryChange?: (query: ApplicantQuery) => void;
  positions: Position[];
  rates: SiteRate[];
  managers: Record<string, string>;
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  /** The application in the drawer, once loaded. */
  open?: Applicant;
  openId?: string;
  onOpen?: (id: string | undefined) => void;
  /** An action is being sent: the drawer's buttons wait. */
  busy?: boolean;
  notice?: Notice | null;
  /** Stories: the drawer opens in this mode. */
  initialMode?: PanelMode;
  showErrors?: boolean;
  onAction?: (id: string, action: ApplicantAction) => void;
  /** Stories: called instead of following the "ดูข้อมูลเต็ม" link. */
  onOpenFull?: (id: string) => void;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

export function ApplicantsScreen({
  role, userName, sites, siteId, today, rows, total, counts, query, onQueryChange, positions, rates, managers, badges = {},
  state = "ready", open, openId, onOpen, busy = false, notice, initialMode, showErrors,
  onAction, onOpenFull, onSiteChange, onRetry, onSignOut,
}: ApplicantsScreenProps) {
  const tabs = TABS[role === "manager" ? "approve" : "hire"];
  const { tab, q: searchText, preferred, page, pageSize } = query;
  const change = (patch: Partial<ApplicantQuery>) => onQueryChange?.({ ...query, page: 1, ...patch });

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const filtered = searchText.trim() !== "" || preferred !== "all";
  const reset = () => change({ q: "", preferred: "all" });

  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const close = useCallback(() => onOpen?.(undefined), [onOpen]);
  const run = (id: string, action: ApplicantAction) => onAction?.(id, action);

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
        badges={badges}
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
                  value={searchText}
                  onChange={(e) => change({ q: e.target.value })}
                />
              </label>
              <label className="select select-sm w-60">
                <span className="label">สะดวกที่</span>
                <select aria-label="สถานที่ที่ผู้สมัครสะดวก" value={preferred} onChange={(e) => change({ preferred: e.target.value })}>
                  <option value="all">ทุกสถานที่</option>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            </div>

            <div role="tablist" aria-label="สถานะใบสมัคร" className="flex gap-1 border-b border-base-300 px-3 pt-2">
              {tabs.map((t) => {
                const n = counts[t] ?? 0;
                const on = t === tab;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${on ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-base-content"}`}
                    onClick={() => change({ tab: t })}
                  >
                    {tabLabel(t)}
                    <span className={`badge badge-sm tabular-nums ${on ? "badge-primary" : "badge-ghost"}`}>{n}</span>
                  </button>
                );
              })}
            </div>

            {total === 0 ? (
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
                  {rows.map((a) => {
                    const wait = daysBetween(a.since, today);
                    return (
                      <tr
                        key={a.id}
                        className={`cursor-pointer border-base-300 hover:bg-base-200 ${a.id === openId ? "bg-primary/5" : ""}`}
                        onClick={() => onOpen?.(a.id)}
                      >
                        <td className="text-xs text-muted tabular-nums">{a.no}</td>
                        <td>
                          <button type="button" className="text-left font-medium hover:underline" onClick={(e) => { e.stopPropagation(); onOpen?.(a.id); }}>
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

            {total > 0 && (
              <Pagination
                from={from}
                shown={rows.length}
                total={total}
                unit="ใบ"
                page={current}
                pages={pages}
                pageSize={pageSize}
                onPage={(n) => onQueryChange?.({ ...query, page: n })}
                onPageSize={(n) => change({ pageSize: n })}
              />
            )}
          </section>
        )}
      </AppShell>

      {open && open.id === openId && (
        <ApplicantDrawer
          applicant={open}
          sites={sites}
          ctx={ctx}
          busy={busy}
          fullHref={`/applicants/${open.id}`}
          onOpenFull={onOpenFull}
          onClose={close}
          initialMode={initialMode}
          showErrors={showErrors}
          handlers={{
            onSend: (e) => run(open.id, { type: "send", employment: e }),
            onWithdraw: () => run(open.id, { type: "withdraw" }),
            onApprove: () => run(open.id, { type: "approve", employeeCode: "" }),
            onReturn: (r) => run(open.id, { type: "return", reason: r }),
            onReject: (r) => run(open.id, { type: "reject", reason: r }),
            onResendPin: () => run(open.id, { type: "resend_pin" }),
          }}
        />
      )}

      <NoticeToast notice={notice} />
    </div>
  );
}
