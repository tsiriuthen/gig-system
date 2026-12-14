"use client";

import { useState } from "react";
import { ConfirmDialog } from "../shell/ConfirmDialog";
import { DateField } from "../shell/DateField";
import { IconButton } from "../shell/IconButton";
import { PencilIcon, SearchIcon, XIcon } from "../shell/icons";
import { Pagination } from "../shell/Pagination";
import { thaiDate } from "../dashboard/thaiDate";
import type { SiteInfo } from "../sites/types";
import { Dialog, Field, card } from "./Dialog";
import { dateLabel, rateErrors, rateOn, type MasterPosition, type SiteRate } from "./types";

export type RateAction =
  | { type: "set"; siteId: string; positionId: string; rate: number; from: string }
  | { type: "cancel"; siteId: string; positionId: string; from: string };

export type RateFilter = "all" | "unset" | "scheduled";
const FILTER_LABEL: Record<RateFilter, string> = { all: "ทั้งหมด", unset: "ยังไม่ตั้ง", scheduled: "ตั้งไว้ล่วงหน้า" };

interface Row { site: SiteInfo; position: MasterPosition; key: string; rate?: SiteRate }

/** Hourly pay by site and position (R1-Q1, R2-Q1), set ahead with a start date (R16-Q3). Layout B: one row per pair. */
export function RatesSection({
  today, sites, positions, rates, initialFilter = "all", initialQuery = "", initialEdit, initialCancel, initialDraft, showErrors = false, onAction,
}: {
  today: string;
  /** Open sites picked on the top bar. */
  sites: SiteInfo[];
  /** Active positions only. */
  positions: MasterPosition[];
  rates: SiteRate[];
  initialFilter?: RateFilter;
  initialQuery?: string;
  /** "siteId:positionId" */
  initialEdit?: string;
  initialCancel?: string;
  initialDraft?: { rate: string; from: string };
  showErrors?: boolean;
  onAction: (a: RateAction, toast: string) => void;
}) {
  const [filter, setFilter] = useState<RateFilter>(initialFilter);
  const [query, setQuery] = useState(initialQuery);
  const [edit, setEdit] = useState(initialEdit);
  const [cancel, setCancel] = useState(initialCancel);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const all: Row[] = sites.flatMap((site) => positions.map((position) => ({
    site, position, key: `${site.id}:${position.id}`,
    rate: rates.find((r) => r.siteId === site.id && r.positionId === position.id),
  })));
  const q = query.trim().toLowerCase();
  const searched = all.filter((r) => !q || r.site.name.toLowerCase().includes(q) || r.position.name.toLowerCase().includes(q));
  const is = (f: RateFilter, r: Row) => {
    const { current, next } = rateOn(r.rate, today);
    return f === "all" || (f === "unset" ? !current : !!next);
  };
  const shown = searched.filter((r) => is(filter, r)).sort((a, b) =>
    Number(!!rateOn(a.rate, today).current) - Number(!!rateOn(b.rate, today).current)
    || a.site.name.localeCompare(b.site.name, "th") || a.position.name.localeCompare(b.position.name, "th"));
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const pageRows = shown.slice(from, from + pageSize);

  const editing = all.find((r) => r.key === edit);
  const cancelling = all.find((r) => r.key === cancel);
  const unset = searched.filter((r) => is("unset", r)).length;

  return (
    <section aria-labelledby="rates-title" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="rates-title" className="text-lg font-semibold">ค่าแรงต่อชั่วโมง</h2>
        <p className="text-sm text-muted">ตามสาขาและตำแหน่ง ใช้กับช่วงจ้างที่อนุมัติตั้งแต่วันที่มีผล คนที่จ้างอยู่แล้วใช้อัตราเดิม</p>
      </div>

      {unset > 0 && (
        <div role="status" className="rounded-box bg-amber-50 px-4 py-3 text-sm text-amber-950">
          ยังไม่ได้ตั้งค่าแรง {unset} รายการ HR ส่งการจ้างของสาขาและตำแหน่งนั้นให้ผู้บริหารไม่ได้จนกว่าจะตั้ง
        </div>
      )}

      <div className={card}>
        <div className="flex flex-wrap items-center gap-3 border-b border-base-300 px-3 pt-2">
          <div role="tablist" aria-label="กรองค่าแรง" className="flex gap-1">
            {(["all", "unset", "scheduled"] as RateFilter[]).map((f) => {
              const n = searched.filter((r) => is(f, r)).length;
              const on = f === filter;
              return (
                <button key={f} type="button" role="tab" aria-selected={on}
                  className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${on ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-base-content"}`}
                  onClick={() => { setFilter(f); setPage(1); }}>
                  {FILTER_LABEL[f]}
                  <span className={`badge badge-sm tabular-nums ${on ? "badge-primary" : f === "unset" && n > 0 ? "border-0 bg-amber-100 text-amber-900" : "badge-ghost"}`}>{n}</span>
                </button>
              );
            })}
          </div>
          <label className="input input-sm mb-2 ml-auto w-72">
            <SearchIcon className="size-4 text-muted" />
            <input type="search" aria-label="ค้นหาสาขาหรือตำแหน่ง" placeholder="ค้นหาสาขาหรือตำแหน่ง" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
          </label>
        </div>

        {shown.length === 0 ? (
          <div className="px-5 py-14 text-center text-sm text-muted">
            {q ? (
              <>
                <p>ไม่พบสาขาหรือตำแหน่งที่ตรงกับ &quot;{query}&quot;</p>
                <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setQuery("")}>ล้างการค้นหา</button>
              </>
            ) : filter === "unset" ? <p>ตั้งค่าแรงครบทุกสาขาและตำแหน่งแล้ว</p>
              : filter === "scheduled" ? <p>ไม่มีค่าแรงที่ตั้งไว้ล่วงหน้า</p>
                : <p>ยังไม่มีสาขาที่เปิดอยู่หรือตำแหน่งที่ใช้งาน</p>}
          </div>
        ) : (
          <>
            <table className="table min-w-[50rem] table-fixed">
              <colgroup>
                <col />
                <col className="w-44" />
                <col className="w-56" />
                <col className="w-44" />
                <col className="w-20" />
              </colgroup>
              <thead>
                <tr className="border-base-300 text-muted">
                  <th>สาขา · ตำแหน่ง</th><th className="text-right">อัตราตอนนี้ (บาท/ชม.)</th><th>ตั้งไว้ล่วงหน้า</th><th>แก้ล่าสุด</th><th><span className="sr-only">จัดการ</span></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => {
                  const { current: now, next } = rateOn(r.rate, today);
                  const last = r.rate?.changes.reduce((a, c) => (c.at > a.at ? c : a));
                  return (
                    <tr key={r.key} className="border-base-300">
                      <td className="whitespace-nowrap"><span className="font-medium">{r.site.name}</span> · {r.position.name}</td>
                      <td className="text-right tabular-nums">
                        {now ? now.rate : <span className="badge badge-sm whitespace-nowrap border-0 bg-amber-100 text-amber-900">ยังไม่ตั้ง</span>}
                      </td>
                      <td>
                        {next ? (
                          <span className="flex items-center gap-1">
                            <span className="badge badge-sm whitespace-nowrap border-0 bg-blue-100 text-blue-800 tabular-nums">{next.rate} ตั้งแต่ {dateLabel(next.from, today)}</span>
                            <IconButton label="ยกเลิกอัตราที่ตั้งไว้" icon={XIcon} onClick={() => setCancel(r.key)} />
                          </span>
                        ) : <span className="text-muted">–</span>}
                      </td>
                      <td className="whitespace-nowrap text-xs text-muted">{last ? `${dateLabel(last.at, today)} · ${last.by}` : "–"}</td>
                      <td className="whitespace-nowrap text-right">
                        <IconButton label={now ? "ตั้งอัตราใหม่" : "ตั้งค่าแรง"} icon={PencilIcon} onClick={() => setEdit(r.key)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination from={from} shown={pageRows.length} total={shown.length} unit="รายการ" page={current} pages={pages} pageSize={pageSize}
              onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />
          </>
        )}
      </div>

      {editing && (
        <RateDialog
          row={editing}
          today={today}
          initialDraft={initialDraft}
          showErrors={showErrors}
          onClose={() => setEdit(undefined)}
          onSave={(rate, fromDate) => {
            setEdit(undefined);
            const label = `${editing.site.name} ${editing.position.name}`;
            onAction(
              { type: "set", siteId: editing.site.id, positionId: editing.position.id, rate, from: fromDate },
              fromDate === today ? `ตั้งค่าแรง${label}เป็น ${rate} บาท/ชม. มีผลวันนี้` : `ตั้งค่าแรง${label}เป็น ${rate} บาท/ชม. มีผลตั้งแต่ ${thaiDate(fromDate)}`,
            );
          }}
        />
      )}

      {cancelling && (() => {
        const { current: now, next } = rateOn(cancelling.rate, today);
        return next && (
          <ConfirmDialog
            tone="warning"
            title={`ยกเลิกอัตรา ${next.rate} บาทที่ตั้งไว้?`}
            consequences={[
              `${cancelling.site.name} ${cancelling.position.name} ตั้งไว้ให้มีผล ${thaiDate(next.from)}`,
              now ? `การจ้างใหม่ใช้ ${now.rate} บาท/ชม. ต่อไป` : "สาขาและตำแหน่งนี้จะยังไม่มีค่าแรง",
            ]}
            confirmLabel="ยกเลิกอัตราที่ตั้งไว้"
            onConfirm={() => {
              setCancel(undefined);
              onAction({ type: "cancel", siteId: cancelling.site.id, positionId: cancelling.position.id, from: next.from }, `ยกเลิกอัตรา ${next.rate} บาทของ${cancelling.site.name} ${cancelling.position.name}แล้ว`);
            }}
            onCancel={() => setCancel(undefined)}
          />
        );
      })()}
    </section>
  );
}

function RateDialog({ row, today, initialDraft, showErrors, onSave, onClose }: {
  row: Row;
  today: string;
  initialDraft?: { rate: string; from: string };
  showErrors: boolean;
  onSave: (rate: number, from: string) => void;
  onClose: () => void;
}) {
  const { current, next } = rateOn(row.rate, today);
  const [draft, setDraft] = useState(initialDraft ?? { rate: "", from: today });
  const [tried, setTried] = useState(showErrors);
  const errors = rateErrors(draft, today);
  const shown = tried ? errors : { rate: "", from: "" };
  const history = [...(row.rate?.changes ?? [])].reverse();

  return (
    <Dialog title={`ค่าแรง${row.site.name} · ${row.position.name}`} onClose={onClose} wide>
      <form noValidate aria-label="ตั้งค่าแรง" className="space-y-4"
        onSubmit={(ev) => { ev.preventDefault(); setTried(true); if (!errors.rate && !errors.from) onSave(Number(draft.rate), draft.from); }}>
        <p className="text-sm">
          อัตราตอนนี้ <span className="font-semibold tabular-nums">{current ? `${current.rate} บาท/ชม.` : "ยังไม่ตั้ง"}</span>
          {next && <span className="text-muted"> · ตั้งไว้ {next.rate} บาท ตั้งแต่ {dateLabel(next.from, today)}</span>}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="ค่าแรงต่อชั่วโมง (บาท)" required error={shown.rate}>
            <input inputMode="decimal" className={`input input-sm w-full tabular-nums ${shown.rate ? "input-error" : ""}`} placeholder={current ? String(current.rate) : "65"} value={draft.rate} onChange={(e) => setDraft({ ...draft, rate: e.target.value })} />
          </Field>
          <div className="text-sm">
            <span className="mb-1 block font-medium">มีผลตั้งแต่ <span className="text-red-700" aria-hidden="true">*</span></span>
            <DateField label="มีผลตั้งแต่" size="sm" value={draft.from} min={today} today={today} invalid={!!shown.from} align="right" onChange={(v) => setDraft({ ...draft, from: v })} />
            {shown.from && <span className="mt-1 block text-red-700">{shown.from}</span>}
          </div>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
          <li>ช่วงจ้างที่อนุมัติตั้งแต่วันที่มีผลใช้อัตรานี้ คนที่จ้างอยู่แล้วใช้อัตราเดิมจนจบช่วงจ้าง</li>
          {next && <li>แทนอัตรา {next.rate} บาทที่ตั้งไว้ {dateLabel(next.from, today)} ถ้าวันที่มีผลเดียวกันหรือก่อนหน้า</li>}
        </ul>
        {history.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted">ประวัติ {history.length} ครั้ง</summary>
            <ul className="mt-2 space-y-1">
              {history.map((c) => (
                <li key={`${c.from}-${c.at}`} className="flex justify-between gap-3 tabular-nums">
                  <span>{c.rate} บาท ตั้งแต่ {dateLabel(c.from, today)}</span>
                  <span className="text-xs text-muted">{dateLabel(c.at, today)} · {c.by}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>ยกเลิก</button>
          <button type="submit" className="btn btn-primary btn-sm">บันทึก</button>
        </div>
      </form>
    </Dialog>
  );
}
