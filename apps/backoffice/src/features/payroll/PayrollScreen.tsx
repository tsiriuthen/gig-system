"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { ConfirmDialog } from "../shell/ConfirmDialog";
import { CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon, EyeIcon, RefreshIcon, SearchIcon, XIcon } from "../shell/icons";
import { IconButton } from "../shell/IconButton";
import { useApiAction } from "../shell/useApiAction";
import { Pagination } from "../shell/Pagination";
import type { NavKey, Role } from "../shell/nav";
import { thaiDate, thaiShortDate } from "../dashboard/thaiDate";
import type { Position } from "../applicants/types";
import type { Employee } from "../employees/types";
import type { TimeEntry } from "../time-entries/types";
import { PayDocument, monthLabel } from "./PayDocument";
import {
  PAY_STATUS, addMonth, baht, monthEnd, canApprove, fileName, nextDocNo, payBadge, payRows,
  type PayApproval, type PayRow, type PayStatus,
} from "./pay";

export type PayFilter = "all" | "ready" | "blocked" | "approved";
const FILTERS: PayFilter[] = ["all", "ready", "blocked", "approved"];
const FILTER_LABEL: Record<PayFilter, string> = { all: "ทั้งหมด", ready: "พร้อมอนุมัติ", blocked: "ยังอนุมัติไม่ได้", approved: "อนุมัติแล้ว" };
const inFilter = (f: PayFilter, s: PayStatus) =>
  f === "all" || (f === "ready" ? s === "ready" : f === "approved" ? s === "approved" : s === "toAdjust" || s === "waiting" || s === "notEnded");

export type PayAction = { type: "approve"; docNo: string; minutes: number } | { type: "revoke"; reason: string } | { type: "download"; fileName: string };

export interface PayrollScreenProps {
  role: Role;
  userName: string;
  /** The sites this user can see; a site manager only their own. */
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  employees: Employee[];
  entries: TimeEntry[];
  approvals: PayApproval[];
  positions: Position[];
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  /** "YYYY-MM"; last month by default. */
  initialMonth?: string;
  initialFilter?: PayFilter;
  initialQuery?: string;
  /** Opens this person's document. */
  initialOpen?: string;
  initialConfirm?: "approve" | "revoke";
  showErrors?: boolean;
  /** Stories: the failure message an action showed. */
  initialError?: string;
  /** Download opens the browser's print dialog to save the document as a PDF. */
  printOnDownload?: boolean;
  /** A promise means the API does it and resolves with every approval; otherwise it applies here (stories). */
  onAction?: (code: string, month: string, action: PayAction) => void | Promise<PayApproval[]>;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

const card = "rounded-box border border-base-300 bg-base-100";
const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

/** Pay (layout B): temporary staff of one month, approved one by one, one document each (payroll.md). */
export function PayrollScreen({
  role, userName, sites, siteId, today, employees, entries, approvals, positions, badges = {}, state = "ready",
  initialMonth, initialFilter = "all", initialQuery = "", initialOpen, initialConfirm, showErrors = false,
  initialError, printOnDownload = false, onAction, onSiteChange, onRetry, onSignOut,
}: PayrollScreenProps) {
  const [month, setMonth] = useState(initialMonth ?? addMonth(today.slice(0, 7), -1));
  const [list, setList] = useState(approvals);
  const [filter, setFilter] = useState<PayFilter>(initialFilter);
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(initialOpen);
  const [confirm, setConfirm] = useState(initialConfirm);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [toast, setToast] = useState("");
  const { busy, failure, track } = useApiAction(initialError);
  // Approvals loaded by the page after the first render replace what is shown.
  const [given, setGiven] = useState(approvals);
  if (given !== approvals) {
    setGiven(approvals);
    setList(approvals);
  }


  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!open || confirm) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(undefined); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, confirm]);

  const siteIds = sites.map((s) => s.id);
  const visible = siteIds.filter((id) => siteId === "all" || id === siteId);
  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const positionName = (id: string) => positions.find((p) => p.id === id)?.name ?? id;
  const mine = employees.filter((e) => visible.includes(e.siteId));

  const rows = payRows(mine, entries, list, month, today);
  const q = query.trim().toLowerCase();
  const searched = rows.filter((r) => !q || r.name.toLowerCase().includes(q) || (r.nickname ?? "").toLowerCase().includes(q) || r.code.toLowerCase().includes(q));
  const order: PayStatus[] = ["ready", "toAdjust", "waiting", "notEnded", "approved"];
  const shownRows = searched
    .filter((r) => inFilter(filter, r.status))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.name.localeCompare(b.name, "th"));
  const pages = Math.max(1, Math.ceil(shownRows.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const pageRows = shownRows.slice(from, from + pageSize);
  const count = (f: PayFilter) => searched.filter((r) => inFilter(f, r.status)).length;

  // Menu badge: ready people in every month that has entries.
  const months = [...new Set(entries.map((e) => e.date.slice(0, 7)))];
  const badge = payBadge(months.flatMap((m) => payRows(mine, entries, list, m, today)), role, siteIds);

  const isThisMonth = month === today.slice(0, 7);
  const sum = (k: "minutes" | "wage", rs: PayRow[]) => rs.reduce((n, r) => n + r[k], 0);

  const openRow = rows.find((r) => r.code === open);

  /** The API's approvals replace the list; without an API (stories) `local` applies the change. */
  const run = async (r: PayRow, a: PayAction, local: (l: PayApproval[]) => PayApproval[], msg: (l: PayApproval[]) => string) => {
    setConfirm(undefined);
    const pending = onAction?.(r.code, month, a);
    const next = pending ? await track(pending) : local(list);
    if (!next) return;
    setList(next);
    setToast(msg(next));
  };
  const approve = (r: PayRow) => {
    const docNo = nextDocNo(month, list);
    void run(r, { type: "approve", docNo, minutes: r.minutes },
      (l) => [...l, { code: r.code, month, docNo, minutes: r.minutes, wage: r.wage, at: today, by: userName }],
      (l) => {
        const a = l.find((x) => x.code === r.code && x.month === month && !x.revoked);
        return `อนุมัติค่าแรง${r.name} ${monthLabel(month)} แล้ว ${baht(a?.wage ?? r.wage)} บาท เลขที่ ${a?.docNo ?? docNo}`;
      });
  };
  const revoke = (r: PayRow, reason: string) =>
    void run(r, { type: "revoke", reason },
      (l) => l.map((a) => (a === r.approval ? { ...a, revoked: { at: today, by: userName, reason } } : a)),
      () => `ยกเลิกการอนุมัติของ${r.name}แล้ว รายการลงเวลาเดือนนี้แก้ได้อีก`);
  const download = (r: PayRow) => {
    onAction?.(r.code, month, { type: "download", fileName: fileName(r) });
    if (printOnDownload) {
      setOpen(r.code);
      // After the document has rendered; the title is the PDF's suggested file name.
      setTimeout(() => {
        const title = document.title;
        document.title = fileName(r);
        window.print();
        document.title = title;
      }, 50);
    } else {
      setToast(`ดาวน์โหลด ${fileName(r)}`);
    }
  };

  const why = (r: PayRow) => {
    if (r.status === "toAdjust") return `ยังมี ${r.toAdjust} รายการที่ต้องปรับเวลา`;
    if (r.status === "waiting") return `ยังมี ${r.waiting} รายการที่รอตัดสินคำขอนอกสถานที่หรือยังทำงานอยู่`;
    if (r.status === "notEnded") return r.endsOn < monthEnd(month) ? `ช่วงจ้างจบ ${thaiShortDate(r.endsOn)} อนุมัติได้หลังจากนั้น` : "เดือนยังไม่จบ อนุมัติได้ตั้งแต่วันที่ 1 เดือนถัดไป";
    return "";
  };

  return (
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      {/* Printing to PDF: only the open document. */}
      <style>{"@media print { body * { visibility: hidden; } [data-print-doc], [data-print-doc] * { visibility: visible; } [data-print-doc] { position: fixed; inset: 0; border: 0; } }"}</style>
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="payroll"
        title="ค่าแรง"
        badges={state === "ready" ? { ...badges, payroll: badge } : badges}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "error" ? (
          <div role="alert" className={`flex flex-col items-center gap-4 ${card} px-6 py-16 text-center`}>
            <p className="font-semibold">โหลดข้อมูลค่าแรงไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}><RefreshIcon className="size-4" />ลองอีกครั้ง</button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1">
                <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label="เดือนก่อน" onClick={() => { setMonth(addMonth(month, -1)); setPage(1); }}><ChevronLeftIcon className="size-4" /></button>
                <h2 className="min-w-40 text-center font-semibold" aria-live="polite">{monthLabel(month)}</h2>
                <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label="เดือนถัดไป" disabled={isThisMonth} onClick={() => { setMonth(addMonth(month, 1)); setPage(1); }}><ChevronRightIcon className="size-4" /></button>
              </div>
              {!isThisMonth && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMonth(today.slice(0, 7)); setPage(1); }}>เดือนนี้</button>}
              <p className="text-sm text-muted">
                พนักงานชั่วคราว {rows.length} คน · ค่าแรงที่อนุมัติแล้ว {baht(sum("wage", rows.filter((r) => r.status === "approved")))} บาท
              </p>
              <label className="input input-sm ml-auto w-64">
                <SearchIcon className="size-4 text-muted" />
                <input type="search" aria-label="ค้นหาพนักงาน" placeholder="ค้นหาชื่อ ชื่อเล่น หรือรหัส" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
              </label>
            </div>

            <section className={card} aria-label={`ค่าแรง ${monthLabel(month)}`}>
              <div role="tablist" aria-label="สถานะการอนุมัติ" className="flex gap-1 border-b border-base-300 px-3 pt-2">
                {FILTERS.map((f) => {
                  const n = count(f);
                  const on = f === filter;
                  return (
                    <button
                      key={f}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${on ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-base-content"}`}
                      onClick={() => { setFilter(f); setPage(1); }}
                    >
                      {FILTER_LABEL[f]}
                      <span className={`badge badge-sm tabular-nums ${on ? "badge-primary" : f === "ready" && n > 0 ? "border-0 bg-blue-100 text-blue-800" : "badge-ghost"}`}>{n}</span>
                    </button>
                  );
                })}
                <p className="ml-auto self-center text-xs text-muted">อนุมัติทีละคน หนึ่งคนหนึ่งเอกสาร · ชั่วโมงหลังปรับเป็นเลขกลม</p>
              </div>

              {state === "loading" ? (
                <div className="space-y-2 p-5" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-8" />)}</div>
              ) : shownRows.length === 0 ? (
                <div className="px-5 py-14 text-center text-sm text-muted">
                  {q ? (
                    <>
                      <p>ไม่พบพนักงานที่ตรงกับ &quot;{query}&quot;</p>
                      <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setQuery("")}>ล้างการค้นหา</button>
                    </>
                  ) : rows.length === 0 ? <p>ไม่มีพนักงานชั่วคราวที่ทำงานใน{monthLabel(month)}</p>
                    : filter === "ready" ? <p>ไม่มีคนที่พร้อมอนุมัติ</p>
                      : filter === "approved" ? <p>ยังไม่ได้อนุมัติใคร</p>
                        : <p>ทุกคนอนุมัติได้แล้ว</p>}
                </div>
              ) : (
                <>
                  <table className="table min-w-[56rem] table-fixed whitespace-nowrap">
                    <colgroup>
                      <col />
                      <col className="w-36" />
                      <col className="w-22" />
                      <col className="w-20" />
                      <col className="w-30" />
                      <col className="w-40" />
                      <col className="w-24" />
                    </colgroup>
                    <thead>
                      <tr className="border-base-300 text-muted">
                        <th>พนักงาน</th><th>สาขา · ตำแหน่ง</th><th className="text-right">ชั่วโมง</th><th className="text-right">อัตรา</th>
                        <th className="text-right">ค่าแรง (บาท)</th><th>สถานะ</th><th><span className="sr-only">จัดการ</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((r) => (
                        <tr key={r.code} className="border-base-300">
                          <td>
                            <button type="button" className="text-left font-medium hover:underline" onClick={() => setOpen(r.code)}>{r.name}</button>
                            {r.nickname && <span className="text-muted"> ({r.nickname})</span>}
                            <div className="text-xs text-muted tabular-nums">{r.code}</div>
                          </td>
                          <td>{siteName(r.siteId)}<div className="text-xs text-muted">{positionName(r.positionId)}</div></td>
                          <td className="text-right tabular-nums">{r.minutes ? hm(r.minutes) : <span className="text-muted">–</span>}</td>
                          <td className="text-right tabular-nums">{r.rates.join(", ") || <span className="text-muted">–</span>}</td>
                          <td className="text-right tabular-nums">{r.minutes ? baht(r.wage) : <span className="text-muted">–</span>}</td>
                          <td>
                            <span className={`badge badge-sm border-0 ${PAY_STATUS[r.status].tone}`}>
                              {r.status === "toAdjust" ? `รอปรับ ${r.toAdjust} รายการ` : PAY_STATUS[r.status].label}
                            </span>
                            {r.status === "approved" && <div className="text-xs text-muted tabular-nums">{r.approval!.docNo}</div>}
                            {r.status !== "approved" && r.revoked.length > 0 && <div className="text-xs text-muted">เคยยกเลิกการอนุมัติ</div>}
                          </td>
                          <td className="text-right">
                            {r.status === "approved" ? (
                              <span className="flex justify-end gap-1">
                                <IconButton label="ดูเอกสาร" icon={EyeIcon} onClick={() => setOpen(r.code)} />
                                <IconButton label="ดาวน์โหลด PDF" icon={DownloadIcon} tone="primary" onClick={() => download(r)} />
                              </span>
                            ) : r.status === "ready" && canApprove(role, siteIds, r) ? (
                              <IconButton label="ตรวจและอนุมัติ" icon={CheckCircleIcon} tone="primary" onClick={() => setOpen(r.code)} />
                            ) : (
                              <IconButton label="ดูร่าง" icon={EyeIcon} onClick={() => setOpen(r.code)} />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-base-300 bg-base-200 text-sm font-semibold text-base-content">
                        <td colSpan={2}>รวม {shownRows.length} คน</td>
                        <td className="text-right tabular-nums">{hm(sum("minutes", shownRows))}</td>
                        <td />
                        <td className="text-right tabular-nums">{baht(sum("wage", shownRows))}</td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                  <Pagination
                    from={from} shown={pageRows.length} total={shownRows.length} unit="คน" page={current} pages={pages} pageSize={pageSize}
                    onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }}
                  />
                </>
              )}
            </section>
          </div>
        )}
      </AppShell>

      {openRow && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-6" onMouseDown={(ev) => { if (ev.target === ev.currentTarget && !confirm) setOpen(undefined); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="pay-title" className="flex max-h-full w-full max-w-3xl flex-col gap-4 rounded-box bg-base-100 p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <h2 id="pay-title" className="flex-1 text-lg font-semibold">ค่าแรง · {openRow.name}</h2>
              <span className={`badge border-0 ${PAY_STATUS[openRow.status].tone}`}>{PAY_STATUS[openRow.status].label}</span>
              <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label="ปิด" onClick={() => setOpen(undefined)}><XIcon className="size-4" /></button>
            </div>

            <div className="min-h-0 overflow-y-auto" data-print-doc>
              <PayDocument row={openRow} siteName={siteName(openRow.siteId)} positionName={positionName(openRow.positionId)} />
            </div>

            {openRow.revoked.map((a) => (
              <p key={a.docNo} className="rounded-box bg-base-200 px-4 py-2 text-xs text-muted">
                เอกสาร {a.docNo} ยกเลิกแล้ว โดย {a.revoked!.by} {thaiDate(a.revoked!.at)}: {a.revoked!.reason}
              </p>
            ))}

            {openRow.status === "ready" && canApprove(role, siteIds, openRow) && confirm === "approve" ? (
              <div role="alert" className="space-y-3 rounded-box bg-blue-50 p-4 text-sm text-blue-950">
                <p className="font-semibold">อนุมัติค่าแรง {baht(openRow.wage)} บาท ({hm(openRow.minutes)} ชม.) ของ{openRow.name}?</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>รายการลงเวลาของ{openRow.name}ใน{monthLabel(month)}ถูกล็อก แก้ไม่ได้อีก</li>
                  <li>ออกเอกสารเลขที่ {nextDocNo(month, list)} ดาวน์โหลดเป็น PDF ได้ทันที</li>
                  <li>ถ้าผิด ต้องให้แอดมินยกเลิกการอนุมัติ</li>
                </ul>
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(undefined)}>ยกเลิก</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => approve(openRow)}>ยืนยันอนุมัติ</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-2">
                {openRow.status === "approved" ? (
                  <>
                    {role === "admin" && <button type="button" className="btn btn-ghost btn-sm mr-auto text-red-700" onClick={() => setConfirm("revoke")}>ยกเลิกการอนุมัติ</button>}
                    <span className="text-xs text-muted">{fileName(openRow)}</span>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => download(openRow)}>ดาวน์โหลด PDF</button>
                  </>
                ) : openRow.status === "ready" ? (
                  canApprove(role, siteIds, openRow)
                    ? <button type="button" className="btn btn-primary btn-sm" onClick={() => setConfirm("approve")}>อนุมัติและออกเอกสาร</button>
                    : <p className="text-sm text-muted">ผู้บริหารของ{siteName(openRow.siteId)}หรือแอดมินเป็นคนอนุมัติ</p>
                ) : (
                  <>
                    <p className="mr-auto text-sm text-amber-900">{why(openRow)}</p>
                    {(openRow.status === "toAdjust" || openRow.status === "waiting") && (
                      <Link href="/time-entries" className="btn btn-outline btn-sm">ไปที่รายการลงเวลา</Link>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {openRow?.approval && confirm === "revoke" && (
        <ConfirmDialog
          title={`ยกเลิกการอนุมัติ ${openRow.approval.docNo}?`}
          consequences={[
            `เอกสาร ${openRow.approval.docNo} ใช้ไม่ได้ ถ้าส่งให้ฝ่ายบัญชีไปแล้วต้องแจ้งเอง`,
            `รายการลงเวลาของ${openRow.name}ใน${monthLabel(month)}กลับมาแก้ได้`,
            "อนุมัติใหม่จะได้เอกสารเลขใหม่",
          ]}
          confirmLabel="ยกเลิกการอนุมัติ"
          reasonLabel="เหตุผล"
          reasonPlaceholder="ตัวอย่าง อนุมัติผิดคน ต้องตรวจเวลาใหม่"
          showErrors={showErrors}
          onConfirm={(reason) => revoke(openRow, reason)}
          onCancel={() => setConfirm(undefined)}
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
