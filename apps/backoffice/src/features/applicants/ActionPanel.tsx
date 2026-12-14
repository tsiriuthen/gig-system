"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { Site } from "../shell/AppShell";
import type { Role } from "../shell/nav";
import { thaiDate } from "../dashboard/thaiDate";
import { DateField } from "@gig/ui";
import { RateNote } from "../settings/RateNote";
import { offeredPositions, rateFor, type SiteRate } from "../settings/types";
import { can } from "./actions";
import type { Applicant, Employment, Position } from "./types";

export type PanelMode = "idle" | "reject" | "return" | "approve";

export interface ActionContext {
  role: Role;
  sites: Site[];
  positions: Position[];
  /** Hourly wage by site and position, from Master (settings.md). */
  rates: SiteRate[];
  /** Site id → manager who approves for it. */
  managers: Record<string, string>;
  today: string;
}

export interface ActionHandlers {
  onSend?: (employment: Employment) => void;
  onWithdraw?: () => void;
  onApprove?: () => void;
  onReturn?: (reason: string) => void;
  onReject?: (reason: string) => void;
  onResendPin?: () => void;
}

function Summary({ employment: e, ctx }: { employment: Employment; ctx: ActionContext }) {
  const site = ctx.sites.find((s) => s.id === e.siteId)?.name ?? e.siteId;
  const position = ctx.positions.find((p) => p.id === e.positionId)?.name ?? e.positionId;
  const { current, next } = rateFor(ctx.rates, e.siteId, e.positionId, ctx.today);
  const rate = current?.rate;
  return (
    <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
      <dt className="text-muted">สาขา</dt><dd className="font-medium">{site}</dd>
      <dt className="text-muted">ตำแหน่ง</dt><dd className="font-medium">{position}</dd>
      <dt className="text-muted">ช่วงวันที่ทำงาน</dt><dd>{thaiDate(e.start)} – {thaiDate(e.end)}</dd>
      <dt className="text-muted">ค่าแรง</dt>
      <dd>
        {rate ? <><span className="font-medium tabular-nums">{rate}</span> บาท/ชม.</> : <span className="text-amber-900">ยังไม่ได้ตั้งใน Master</span>}
        {next && <span className="block text-xs text-blue-800">{next.rate} บาท/ชม. ถ้าอนุมัติตั้งแต่ {thaiDate(next.from)}</span>}
      </dd>
      {e.note && <><dt className="text-muted">หมายเหตุ</dt><dd>{e.note}</dd></>}
    </dl>
  );
}

function Box({ tone, children }: { tone: "info" | "warn" | "ok" | "muted"; children: ReactNode }) {
  const cls = {
    info: "border-sky-200 bg-sky-50 text-sky-950",
    warn: "border-amber-200 bg-amber-50 text-amber-950",
    ok: "border-green-200 bg-green-50 text-green-950",
    muted: "border-base-300 bg-base-200 text-base-content",
  }[tone];
  return <div role="status" className={`rounded-box border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

/** A reason is required for "ไม่รับ" and "ไม่อนุมัติ" (applicants.md, [เสนอ]). */
function ReasonForm({
  title, hint, confirm, danger, onCancel, onConfirm,
}: { title: string; hint: string; confirm: string; danger?: boolean; onCancel: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const missing = reason.trim() === "";
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => { e.preventDefault(); setTried(true); if (!missing) onConfirm(reason.trim()); }}
    >
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">เหตุผล</span>
        <textarea
          className={`textarea w-full ${tried && missing ? "textarea-error" : ""}`}
          rows={3}
          maxLength={500}
          placeholder="ตัวอย่าง ช่วงเวลาที่สะดวกไม่ตรงกับกะที่เปิดรับ"
          value={reason}
          autoFocus
          aria-invalid={tried && missing}
          onChange={(e) => setReason(e.target.value)}
        />
        {tried && missing && <span className="mt-1 block text-sm text-red-700">ใส่เหตุผล</span>}
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>ยกเลิก</button>
        <button type="submit" className={`btn btn-sm ${danger ? "btn-error" : "btn-primary"}`}>{confirm}</button>
      </div>
    </form>
  );
}

function EmploymentForm({
  applicant: ap, ctx, showErrors, onSend, onReject,
}: { applicant: Applicant; ctx: ActionContext; showErrors: boolean; onSend: (e: Employment) => void; onReject: () => void }) {
  const [siteId, setSiteId] = useState(ap.employment?.siteId ?? "");
  const [start, setStart] = useState(ap.employment?.start ?? "");
  const [end, setEnd] = useState(ap.employment?.end ?? "");
  const [positionId, setPositionId] = useState(ap.employment?.positionId ?? "");
  const [note, setNote] = useState(ap.employment?.note ?? "");
  const [tried, setTried] = useState(showErrors);

  const errors = {
    siteId: !siteId ? "เลือกสาขา" : "",
    start: !start ? "เลือกวันเริ่ม" : start < ctx.today ? "วันเริ่มต้องไม่ก่อนวันนี้" : "",
    end: !end ? "เลือกวันสิ้นสุด" : start && end < start ? "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม" : "",
    positionId: !positionId ? "เลือกตำแหน่ง" : ctx.positions.find((p) => p.id === positionId)?.inactive ? "ตำแหน่งนี้ปิดใช้งานแล้ว เลือกตำแหน่งอื่น" : "",
    rate: siteId && positionId && !rateFor(ctx.rates, siteId, positionId, ctx.today).current ? "ให้แอดมินตั้งค่าแรงก่อน แล้วจึงส่งให้ผู้บริหาร" : "",
  };
  const ok = Object.values(errors).every((e) => !e);
  const err = (k: keyof typeof errors) => (tried ? errors[k] : "");

  const preferred = ctx.sites.filter((s) => ap.preferredSites.includes(s.id));
  const others = ctx.sites.filter((s) => !ap.preferredSites.includes(s.id));
  const returnedFrom = ap.returned ? ap.employment?.siteId : undefined;

  // A div, not a label: a label around the calendar would reopen it when a click lands on its heading.
  const field = (label: string, key: keyof typeof errors, control: ReactNode) => (
    <div>
      <span className="mb-1 block text-sm font-medium">{label} <span className="text-red-700" aria-hidden="true">*</span></span>
      {control}
      {err(key) && <span className="mt-1 block text-sm text-red-700">{err(key)}</span>}
    </div>
  );

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (ok) onSend({ siteId, start, end, positionId, note: note.trim() || undefined });
      }}
    >
      <p className="font-semibold">ข้อมูลการจ้าง</p>
      {field("สาขา", "siteId",
        <select aria-label="สาขา" className={`select w-full ${err("siteId") ? "select-error" : ""}`} value={siteId} aria-invalid={!!err("siteId")} onChange={(e) => setSiteId(e.target.value)}>
          <option value="" disabled>เลือกสาขา</option>
          <optgroup label="สาขาที่ผู้สมัครสะดวก">
            {preferred.map((s) => <option key={s.id} value={s.id}>{s.name}{s.id === returnedFrom ? " (ถูกส่งกลับ)" : ""}</option>)}
          </optgroup>
          {others.length > 0 && (
            <optgroup label="สาขาอื่น">
              {others.map((s) => <option key={s.id} value={s.id}>{s.name}{s.id === returnedFrom ? " (ถูกส่งกลับ)" : ""}</option>)}
            </optgroup>
          )}
        </select>,
      )}
      <div className="grid grid-cols-2 gap-3">
        {field("วันเริ่ม", "start",
          <DateField label="วันเริ่ม" value={start} min={ctx.today} today={ctx.today} invalid={!!err("start")} onChange={(d) => { setStart(d); if (end && end < d) setEnd(""); }} />,
        )}
        {field("วันสิ้นสุด", "end",
          <DateField label="วันสิ้นสุด" value={end} min={start || ctx.today} today={ctx.today} invalid={!!err("end")} align="right" onChange={setEnd} />,
        )}
      </div>
      {field("ตำแหน่ง", "positionId",
        <select aria-label="ตำแหน่ง" className={`select w-full ${err("positionId") ? "select-error" : ""}`} value={positionId} aria-invalid={!!err("positionId")} onChange={(e) => setPositionId(e.target.value)}>
          <option value="" disabled>เลือกตำแหน่ง</option>
          {offeredPositions(ctx.positions, ap.employment?.positionId).map((p) => <option key={p.id} value={p.id}>{p.name}{p.inactive ? " (ปิดใช้งาน)" : ""}</option>)}
        </select>,
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-medium">หมายเหตุ <span className="font-normal text-muted">(ไม่บังคับ)</span></span>
        <textarea className="textarea w-full" rows={2} maxLength={500} placeholder="ตัวอย่าง ขอเริ่มหลังสอบปลายภาค" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <RateNote rates={ctx.rates} siteId={siteId} positionId={positionId} today={ctx.today} error={err("rate")} />
      <div className="flex items-center gap-2 pt-1">
        <button type="button" className="btn btn-outline btn-error btn-sm" onClick={onReject}>ไม่รับ</button>
        <button type="submit" className="btn btn-primary btn-sm ml-auto">ส่งให้ผู้บริหาร</button>
      </div>
    </form>
  );
}

/** What the signed-in user can do with this application now. Used in the drawer and on the full page. */
export function ActionPanel({
  applicant: ap, ctx, handlers = {}, initialMode = "idle", showErrors = false,
}: { applicant: Applicant; ctx: ActionContext; handlers?: ActionHandlers; /** Stories only. */ initialMode?: PanelMode; /** Stories only. */ showErrors?: boolean }) {
  const [mode, setMode] = useState<PanelMode>(initialMode);
  const idle = () => setMode("idle");
  const manager = ap.employment ? ctx.managers[ap.employment.siteId] : undefined;
  const allowed = (action: Parameters<typeof can>[2]) => can(ap, ctx.role, action);

  if (ap.status === "reviewing") {
    if (!allowed("send")) return <Box tone="muted">ใบสมัครนี้อยู่ระหว่าง HR พิจารณา</Box>;
    if (mode === "reject") {
      return (
        <ReasonForm
          title="ไม่รับใบสมัครนี้"
          hint="ใบสมัครจะปิด ผู้บริหารจะไม่เห็นใบนี้อีก"
          confirm="ยืนยันไม่รับ"
          danger
          onCancel={idle}
          onConfirm={(r) => { idle(); handlers.onReject?.(r); }}
        />
      );
    }
    return (
      <div className="space-y-4">
        {ap.returned && (
          <Box tone="warn">
            <p className="font-semibold">ผู้บริหารส่งกลับ</p>
            <p>{ap.returned.reason}</p>
            <p className="mt-1 text-xs opacity-80">{ap.returned.by} · {thaiDate(ap.returned.at)}</p>
          </Box>
        )}
        <EmploymentForm applicant={ap} ctx={ctx} showErrors={showErrors} onSend={(e) => handlers.onSend?.(e)} onReject={() => setMode("reject")} />
      </div>
    );
  }

  if (ap.status === "awaiting_approval" && ap.employment) {
    if (allowed("return") && mode === "return") {
      return (
        <ReasonForm
          title="ไม่อนุมัติ"
          hint="ใบสมัครจะกลับไปให้ HR พร้อมเหตุผลนี้ HR เลือกสาขาอื่นแล้วส่งใหม่ได้"
          confirm="ส่งกลับให้ HR"
          onCancel={idle}
          onConfirm={(r) => { idle(); handlers.onReturn?.(r); }}
        />
      );
    }
    if (allowed("approve") && mode === "approve") {
      return (
        <div className="space-y-3">
          <p className="font-semibold">ยืนยันรับ {ap.firstName} {ap.lastName}</p>
          <Summary employment={ap.employment} ctx={ctx} />
          <Box tone="info">ระบบจะสร้างพนักงาน และส่งลิงก์ตั้ง PIN ไปที่ <span className="font-semibold">{ap.email}</span></Box>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={idle}>ยกเลิก</button>
            <button type="button" className="btn btn-primary btn-sm" autoFocus onClick={() => { idle(); handlers.onApprove?.(); }}>ยืนยันอนุมัติ</button>
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <p className="font-semibold">ข้อมูลการจ้าง</p>
        <Summary employment={ap.employment} ctx={ctx} />
        {allowed("approve") ? (
          <div className="flex items-center gap-2 pt-1">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode("return")}>ไม่อนุมัติ</button>
            <button type="button" className="btn btn-primary btn-sm ml-auto" onClick={() => setMode("approve")}>อนุมัติ</button>
          </div>
        ) : (
          <Box tone="info">
            รอ <span className="font-semibold">{manager ?? "ผู้บริหารสาขา"}</span> อนุมัติ
          </Box>
        )}
        {allowed("recall") && (
          <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={() => handlers.onWithdraw?.()}>ดึงกลับมาแก้ไข</button>
        )}
      </div>
    );
  }

  if (ap.status === "hired") {
    return (
      <div className="space-y-4">
        <Box tone="ok">
          <p className="font-semibold">รับเข้าทำงานแล้ว</p>
          <p>
            รหัสพนักงาน <span className="font-semibold tabular-nums">{ap.employeeCode}</span>
            {ap.pinSet ? " · ตั้ง PIN แล้ว" : ap.pinEmail?.sent !== false && " · ส่งอีเมลลิงก์ตั้ง PIN แล้ว"}
          </p>
        </Box>
        {ap.pinEmail?.sent === false && !ap.pinSet && (
          <Box tone="warn">
            <p className="font-semibold">ส่งอีเมลลิงก์ตั้ง PIN ไม่สำเร็จ</p>
            <p>ผู้สมัครยังได้รับเข้าทำงาน กดส่งใหม่ไปที่ {ap.pinEmail.to}</p>
          </Box>
        )}
        {ap.employment && <Summary employment={ap.employment} ctx={ctx} />}
        <div className="flex flex-wrap gap-2">
          <Link className="btn btn-outline btn-sm" href={`/employees/${ap.employeeCode}`}>ดูข้อมูลพนักงาน</Link>
          {!ap.pinSet && ap.pinEmail && allowed("resend_pin_email") && (
            <button type="button" className={`btn btn-sm ${ap.pinEmail.sent ? "btn-ghost text-primary" : "btn-primary"}`} onClick={() => handlers.onResendPin?.()}>
              ส่งลิงก์ตั้ง PIN ใหม่
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <Box tone="muted">
      <p className="font-semibold">ไม่รับ</p>
      <p>{ap.rejectReason}</p>
    </Box>
  );
}
