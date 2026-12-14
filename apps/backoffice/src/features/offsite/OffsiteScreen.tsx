"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { RefreshIcon, SearchIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import { PAGE_SIZES, Pagination } from "../shell/Pagination";
import { useApiAction } from "../shell/useApiAction";
import { OffsiteCard } from "./OffsiteCard";
import { OFFSITE_STATUS, canDecide, type LatLng, type OffsiteRequest, type OffsiteStatus } from "./types";

export type OffsiteTab = OffsiteStatus | "all";
const TABS: OffsiteTab[] = ["pending", "approved", "rejected", "all"];
const tabLabel = (t: OffsiteTab) => (t === "all" ? "ทั้งหมด" : OFFSITE_STATUS[t].label);

export type OffsiteAction = { type: "approve" } | { type: "reject"; reason: string };

export interface OffsiteScreenProps {
  role: Role;
  userName: string;
  /** Sites this user may see. A site manager sees only these. */
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  requests: OffsiteRequest[];
  siteLocations: Record<string, LatLng>;
  /** Other menu badges; the "คำขอนอกสถานที่" badge is counted from `requests`. */
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  initialTab?: OffsiteTab;
  initialQuery?: string;
  /** Stories: open the reason form on this request. */
  initialRejectId?: string;
  showErrors?: boolean;
  /** An error from the last decision, shown as a toast (stories). */
  initialError?: string;
  /**
   * Decides the request. A promise means the API does it: the screen waits and shows the request
   * it resolves with, or the rejected promise's message. Nothing returned: decided here (stories).
   */
  onDecide?: (id: string, action: OffsiteAction) => void | Promise<OffsiteRequest>;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

function matches(r: OffsiteRequest, q: string) {
  if (!q) return true;
  const hay = `${r.firstName} ${r.lastName} ${r.nickname ?? ""} ${r.employeeCode}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

const stamp = (r: OffsiteRequest) => `${r.date} ${r.time}`;

/** Offsite requests as a queue of cards, decided on the card (layout B). */
export function OffsiteScreen({
  role, userName, sites, siteId, today, requests, siteLocations, badges = {}, state = "ready",
  initialTab = "pending", initialQuery = "", initialRejectId, showErrors, initialError, onDecide, onSiteChange, onRetry, onSignOut,
}: OffsiteScreenProps) {
  const [list, setList] = useState(requests);
  // Requests loaded by the page after the first render replace the list.
  const [given, setGiven] = useState(requests);
  if (given !== requests) {
    setGiven(requests);
    setList(requests);
  }
  const { busy, failure, track } = useApiAction(initialError);
  const [tab, setTab] = useState<OffsiteTab>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const siteIds = sites.map((s) => s.id);
  const mine = useMemo(() => (role === "manager" ? list.filter((r) => sites.some((s) => s.id === r.siteId)) : list), [role, sites, list]);
  const visible = siteId === "all" ? mine : mine.filter((r) => r.siteId === siteId);
  const inTab = (t: OffsiteTab) => visible.filter((r) => t === "all" || r.status === t);
  // Waiting: oldest first. Decided: newest first.
  const rows = inTab(tab)
    .filter((r) => matches(r, query.trim()))
    .sort((a, b) => (tab === "pending" ? stamp(a).localeCompare(stamp(b)) : stamp(b).localeCompare(stamp(a))));
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const shown = rows.slice(from, from + pageSize);
  const filtered = query.trim() !== "";
  const badge = mine.filter((r) => r.status === "pending" && canDecide(role, userName, siteIds, r)).length;
  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;

  const decide = async (r: OffsiteRequest, action: OffsiteAction) => {
    const pending = onDecide?.(r.id, action);
    if (pending) {
      const next = await track(pending);
      if (!next) return;
      setList((l) => l.map((x) => (x.id === r.id ? next : x)));
    } else {
      const decision = { by: userName, at: today, note: action.type === "reject" ? action.reason : undefined };
      setList((l) => l.map((x) => (x.id === r.id ? { ...x, status: action.type === "approve" ? "approved" : "rejected", decision } : x)));
    }
    const name = `${r.firstName} ${r.lastName}`;
    setToast(action.type === "approve" ? `อนุมัติคำขอของ${name}แล้ว นับชั่วโมงให้แล้ว` : `ไม่อนุมัติคำขอของ${name}แล้ว พนักงานจะเห็นเหตุผล`);
  };

  return (
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="offsite"
        title="คำขอนอกสถานที่"
        badges={{ ...badges, offsite: badge }}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className="flex flex-col items-center gap-4 rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
            <p className="font-semibold">โหลดคำขอไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}>
              <RefreshIcon className="size-4" />
              ลองอีกครั้ง
            </button>
          </div>
        ) : state === "loading" ? (
          <div className="flex flex-col gap-4" aria-busy="true">
            <div className="skeleton h-10 w-[32rem]" />
            <div className="skeleton h-40 w-full" />
            <div className="skeleton h-40 w-full" />
          </div>
        ) : (
          <div className="mx-auto flex max-w-4xl flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-base-300">
              <div role="tablist" aria-label="สถานะคำขอ" className="flex gap-1">
                {TABS.map((t) => {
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
              <label className="input input-sm mb-2 w-72">
                <SearchIcon className="size-4 text-muted" />
                <input
                  type="search"
                  aria-label="ค้นหาชื่อหรือรหัสพนักงาน"
                  placeholder="ค้นหาชื่อ รหัสพนักงาน"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                />
              </label>
            </div>

            {rows.length === 0 ? (
              <div className="rounded-box border border-base-300 bg-base-100 px-5 py-14 text-center text-sm text-muted">
                {filtered ? (
                  <>
                    <p>ไม่พบคำขอที่ตรงกับการค้นหา</p>
                    <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setQuery("")}>ล้างการค้นหา</button>
                  </>
                ) : tab === "pending" ? (
                  <>
                    <p className="font-semibold text-base-content">ไม่มีคำขอรออนุมัติ</p>
                    <p className="mt-1">คำขอใหม่จะขึ้นที่นี่ และส่งอีเมลแจ้งผู้บริหารของสาขานั้น</p>
                  </>
                ) : (
                  <p>{tab === "all" ? "ยังไม่มีคำขอนอกสถานที่" : `ไม่มีคำขอที่${tabLabel(tab)}`}</p>
                )}
              </div>
            ) : (
              <ul className="flex flex-col gap-3" aria-label={`คำขอ${tabLabel(tab)}`}>
                {shown.map((r) => (
                  <li key={r.id}>
                    <OffsiteCard
                      request={r}
                      siteName={siteName(r.siteId)}
                      siteLocation={siteLocations[r.siteId]}
                      today={today}
                      decidable={canDecide(role, userName, siteIds, r)}
                      initialRejecting={r.id === initialRejectId}
                      showErrors={r.id === initialRejectId && showErrors}
                      onApprove={() => decide(r, { type: "approve" })}
                      onReject={(reason) => decide(r, { type: "reject", reason })}
                    />
                  </li>
                ))}
              </ul>
            )}

            {rows.length > pageSize && (
              <div className="rounded-box border border-base-300 bg-base-100">
                <Pagination
                  from={from}
                  shown={shown.length}
                  total={rows.length}
                  all={filtered ? inTab(tab).length : undefined}
                  unit="คำขอ"
                  page={current}
                  pages={pages}
                  pageSize={pageSize}
                  onPage={setPage}
                  onPageSize={(n) => { setPageSize(n); setPage(1); }}
                />
              </div>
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
