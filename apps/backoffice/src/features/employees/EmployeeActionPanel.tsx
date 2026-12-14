"use client";

import { useState, type ReactNode } from "react";
import { addDays, thaiDate } from "../dashboard/thaiDate";
import { ConfirmDialog } from "../shell/ConfirmDialog";
import { DateField } from "../shell/DateField";
import type { Role } from "../shell/nav";
import type { ActionContext } from "../applicants/ActionPanel";
import { RateNote } from "../settings/RateNote";
import { offeredPositions, rateFor } from "../settings/types";
import type { EmployeeAction } from "./actions";
import { currentTerm, fullName, statusOf, type Employee, type TermRequest } from "./types";

export type EmployeePanelMode = "idle" | "extend" | "rehire" | "decline";
export type EmployeeConfirm = "suspend" | "terminate";

const canManage = (role: Role) => role === "hr" || role === "admin";
const canApprove = (role: Role) => role === "manager" || role === "admin";
const KIND = { extend: "ขยายช่วงจ้าง", rehire: "จ้างซ้ำ" };

function Box({ tone, children }: { tone: "info" | "warn" | "ok" | "muted" | "danger"; children: ReactNode }) {
  const cls = {
    info: "border-sky-200 bg-sky-50 text-sky-950",
    warn: "border-amber-200 bg-amber-50 text-amber-950",
    ok: "border-green-200 bg-green-50 text-green-950",
    muted: "border-base-300 bg-base-200 text-base-content",
    danger: "border-red-200 bg-red-50 text-red-950",
  }[tone];
  return <div role="status" className={`rounded-box border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

function RequestSummary({ request: r, employee: e, ctx }: { request: TermRequest; employee: Employee; ctx: ActionContext }) {
  const site = ctx.sites.find((s) => s.id === r.siteId)?.name ?? r.siteId;
  const position = ctx.positions.find((p) => p.id === r.positionId)?.name ?? r.positionId;
  const { current, next } = rateFor(ctx.rates, r.siteId, r.positionId, ctx.today);
  const rate = current?.rate;
  const was = currentTerm(e)?.rate;
  return (
    <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
      <dt className="text-muted">คำขอ</dt><dd className="font-medium">{KIND[r.kind]}</dd>
      <dt className="text-muted">สาขา</dt><dd>{site}</dd>
      <dt className="text-muted">ตำแหน่ง</dt><dd>{position}</dd>
      <dt className="text-muted">ช่วงวันที่</dt><dd>{thaiDate(r.start)} – {thaiDate(r.end)}</dd>
      <dt className="text-muted">ค่าแรง</dt>
      <dd>
        {rate ? <><span className="font-medium tabular-nums">{rate}</span> บาท/ชม.</> : <span className="text-amber-900">ยังไม่ได้ตั้งใน Master</span>}
        {rate && was && was !== rate && <span className="text-muted"> (ช่วงก่อน {was})</span>}
        {next && <span className="block text-xs text-blue-800">{next.rate} บาท/ชม. ถ้าอนุมัติตั้งแต่ {thaiDate(next.from)}</span>}
      </dd>
      {r.note && <><dt className="text-muted">หมายเหตุ</dt><dd>{r.note}</dd></>}
      <dt className="text-muted">ส่งโดย</dt><dd>{r.by} · {thaiDate(r.at)}</dd>
    </dl>
  );
}

/** A reason is required to turn a request down. */
function DeclineForm({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const missing = reason.trim() === "";
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!missing) onConfirm(reason.trim()); }}>
      <div>
        <p className="font-semibold">ไม่อนุมัติคำขอ</p>
        <p className="text-sm text-muted">HR จะเห็นเหตุผลนี้ ช่วงจ้างเดิมไม่เปลี่ยน</p>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">เหตุผล</span>
        <textarea
          className={`textarea w-full ${tried && missing ? "textarea-error" : ""}`}
          rows={3}
          maxLength={500}
          placeholder="ตัวอย่าง ช่วงหลังปีใหม่ลูกค้าน้อย ไม่ต้องเพิ่มคน"
          value={reason}
          autoFocus
          aria-invalid={tried && missing}
          onChange={(e) => setReason(e.target.value)}
        />
        {tried && missing && <span className="mt-1 block text-sm text-red-700">ใส่เหตุผล</span>}
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>ยกเลิก</button>
        <button type="submit" className="btn btn-primary btn-sm">ส่งกลับให้ HR</button>
      </div>
    </form>
  );
}

/** Extend the current term (same site and position), or hire again after it ended (R1-Q9, R5-Q2). */
function TermForm({
  kind, employee: e, ctx, showErrors, onCancel, onSend,
}: {
  kind: TermRequest["kind"];
  employee: Employee;
  ctx: ActionContext;
  showErrors: boolean;
  onCancel: () => void;
  onSend: (r: Omit<TermRequest, "by" | "at">) => void;
}) {
  const t = currentTerm(e);
  const extend = kind === "extend";
  const fixedStart = extend && t ? addDays(t.end, 1) : "";
  const [siteId, setSiteId] = useState(e.siteId);
  const [positionId, setPositionId] = useState(e.positionId);
  const [start, setStart] = useState(fixedStart);
  const [end, setEnd] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(showErrors);

  const errors = {
    start: !start ? "เลือกวันเริ่ม" : !extend && start < ctx.today ? "วันเริ่มต้องไม่ก่อนวันนี้" : "",
    end: !end ? "เลือกวันสิ้นสุด" : start && end < start ? "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม" : "",
    position: ctx.positions.find((p) => p.id === positionId)?.inactive
      ? extend ? "ตำแหน่งนี้ปิดใช้งานแล้ว ขยายช่วงจ้างไม่ได้ ขอจ้างซ้ำในตำแหน่งอื่นแทน" : "ตำแหน่งนี้ปิดใช้งานแล้ว เลือกตำแหน่งอื่น" : "",
    rate: rateFor(ctx.rates, siteId, positionId, ctx.today).current ? "" : "ให้แอดมินตั้งค่าแรงก่อน แล้วจึงส่งให้ผู้บริหาร",
  };
  const ok = !errors.start && !errors.end && !errors.position && !errors.rate;
  const err = (k: keyof typeof errors) => (tried ? errors[k] : "");
  const manager = ctx.managers[siteId];

  const label = (text: string, control: ReactNode, error?: string) => (
    <div>
      <span className="mb-1 block text-sm font-medium">{text} <span className="text-red-700" aria-hidden="true">*</span></span>
      {control}
      {error && <span className="mt-1 block text-sm text-red-700">{error}</span>}
    </div>
  );

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        setTried(true);
        if (ok) onSend({ kind, siteId, positionId, start, end, note: note.trim() || undefined });
      }}
    >
      <div>
        <p className="font-semibold">{extend ? "ขอขยายช่วงจ้าง" : "ขอจ้างซ้ำ"}</p>
        <p className="text-sm text-muted">มีผลเมื่อ {manager ?? "ผู้บริหารสาขา"} อนุมัติ</p>
      </div>

      {extend ? (
        <p className="text-sm">
          ช่วงเดิมสิ้นสุด <span className="font-medium">{t ? thaiDate(t.end) : "–"}</span> ต่อไปตั้งแต่ {thaiDate(fixedStart)}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {label("สาขา", (
            <select aria-label="สาขา" className="select w-full" value={siteId} onChange={(ev) => setSiteId(ev.target.value)}>
              {ctx.sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          ))}
          {label("ตำแหน่ง", (
            <select aria-label="ตำแหน่ง" className="select w-full" value={positionId} onChange={(ev) => setPositionId(ev.target.value)}>
              {offeredPositions(ctx.positions, e.positionId).map((p) => <option key={p.id} value={p.id}>{p.name}{p.inactive ? " (ปิดใช้งาน)" : ""}</option>)}
            </select>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {!extend && label("วันเริ่ม", (
          <DateField label="วันเริ่ม" value={start} min={ctx.today} today={ctx.today} invalid={!!err("start")} onChange={(d) => { setStart(d); if (end && end < d) setEnd(""); }} />
        ), err("start"))}
        {label(extend ? "ขยายถึงวันที่" : "วันสิ้นสุด", (
          <DateField label={extend ? "ขยายถึงวันที่" : "วันสิ้นสุด"} value={end} min={start || ctx.today} today={ctx.today} invalid={!!err("end")} align={extend ? "left" : "right"} onChange={setEnd} />
        ), err("end"))}
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">หมายเหตุ <span className="font-normal text-muted">(ไม่บังคับ)</span></span>
        <textarea className="textarea w-full" rows={2} maxLength={300} value={note} onChange={(ev) => setNote(ev.target.value)} />
      </label>

      {tried && errors.position && <p role="alert" className="text-sm text-red-700">{errors.position}</p>}
      <RateNote rates={ctx.rates} siteId={siteId} positionId={positionId} today={ctx.today} error={tried ? errors.rate : ""} />

      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>ยกเลิก</button>
        <button type="submit" className="btn btn-primary btn-sm">ส่งให้ผู้บริหารอนุมัติ</button>
      </div>
    </form>
  );
}

/** What this user can do with the employee now. Suspending and terminating ask first (employees.md). */
export function EmployeeActionPanel({
  employee: e, ctx, onAction, initialMode = "idle", initialConfirm, showErrors = false,
}: {
  employee: Employee;
  ctx: ActionContext;
  onAction: (a: EmployeeAction) => void;
  initialMode?: EmployeePanelMode;
  initialConfirm?: EmployeeConfirm;
  showErrors?: boolean;
}) {
  const [mode, setMode] = useState<EmployeePanelMode>(initialMode);
  const [confirm, setConfirm] = useState<EmployeeConfirm | undefined>(initialConfirm);
  const status = statusOf(e, ctx.today);
  const manage = canManage(ctx.role);
  const name = fullName(e);
  const t = currentTerm(e);
  const idle = () => setMode("idle");

  if (mode === "extend" || mode === "rehire") {
    return <TermForm kind={mode} employee={e} ctx={ctx} showErrors={showErrors} onCancel={idle} onSend={(r) => onAction({ type: "request", request: r })} />;
  }
  if (mode === "decline") {
    return <DeclineForm onCancel={idle} onConfirm={(reason) => onAction({ type: "declineRequest", reason })} />;
  }

  const r = e.request;
  const approver = r && (ctx.managers[r.siteId] ?? "ผู้บริหารสาขา");
  const mayApprove = r && canApprove(ctx.role) && (ctx.role === "admin" || ctx.sites.some((s) => s.id === r.siteId));

  const buttons: ReactNode[] = [];
  if (manage) {
    if (e.type === "temp" && (status === "active" || status === "upcoming") && !r) {
      buttons.push(<button key="extend" type="button" className="btn btn-primary btn-sm" onClick={() => setMode("extend")}>ขอขยายช่วงจ้าง</button>);
    }
    if (status === "ended" && !r) {
      buttons.push(<button key="rehire" type="button" className="btn btn-primary btn-sm" onClick={() => setMode("rehire")}>จ้างซ้ำ</button>);
    }
    if (status === "suspended") {
      buttons.push(<button key="resume" type="button" className="btn btn-primary btn-sm" onClick={() => onAction({ type: "resume" })}>เปิดกลับ</button>);
    }
    if (status === "active" || status === "upcoming") {
      buttons.push(<button key="suspend" type="button" className="btn btn-outline btn-sm border-amber-400 text-amber-800 hover:border-amber-500 hover:bg-amber-50" onClick={() => setConfirm("suspend")}>พักงาน</button>);
    }
    if (status !== "terminated" && status !== "ended") {
      buttons.push(<button key="terminate" type="button" className="btn btn-outline btn-sm border-red-300 text-red-700 hover:border-red-400 hover:bg-red-50" onClick={() => setConfirm("terminate")}>เลิกจ้าง</button>);
    }
  }

  return (
    <div className="space-y-4">
      <p className="font-semibold">การดำเนินการ</p>

      {status === "upcoming" && t && <Box tone="info">เริ่มงาน {thaiDate(t.start)} ลงเวลาได้ตั้งแต่วันนั้น</Box>}
      {status === "suspended" && e.hold && (
        <Box tone="warn">
          <p className="font-semibold">พักงานอยู่ ลงเวลาไม่ได้</p>
          <p>{e.hold.reason}</p>
          <p className="mt-1 text-xs opacity-80">{e.hold.by} · {thaiDate(e.hold.at)}</p>
        </Box>
      )}
      {status === "terminated" && e.hold && (
        <Box tone="danger">
          <p className="font-semibold">เลิกจ้างแล้ว บัญชีลงเวลาปิดถาวร</p>
          <p>{e.hold.reason}</p>
          <p className="mt-1 text-xs opacity-80">{e.hold.by} · {thaiDate(e.hold.at)}</p>
        </Box>
      )}
      {status === "ended" && t && !r && <Box tone="muted">พ้นช่วงจ้างเมื่อ {thaiDate(t.end)} บัญชีลงเวลาปิดแล้ว จ้างซ้ำได้โดยใช้บัญชีเดิม</Box>}

      {e.declined && !r && manage && (
        <Box tone="warn">
          <p className="font-semibold">{e.declined.by} ไม่อนุมัติ{KIND[e.declined.kind]}</p>
          <p>{e.declined.reason}</p>
          <p className="mt-1 text-xs opacity-80">{thaiDate(e.declined.at)}</p>
        </Box>
      )}

      {r && (
        <div className="space-y-3">
          <Box tone="warn">รอ {approver} อนุมัติ{KIND[r.kind]}</Box>
          <RequestSummary request={r} employee={e} ctx={ctx} />
          {mayApprove ? (
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode("decline")}>ไม่อนุมัติ</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onAction({ type: "approveRequest" })}>อนุมัติ</button>
            </div>
          ) : manage && (
            <div className="flex justify-end">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onAction({ type: "cancelRequest" })}>ยกเลิกคำขอ</button>
            </div>
          )}
        </div>
      )}

      {!e.pinSet && status !== "terminated" && (
        <Box tone="warn">
          <p className="font-semibold">ยังไม่ได้ตั้ง PIN</p>
          <p>ส่งลิงก์ไปที่ {e.email}{e.pinSentAt && ` เมื่อ ${thaiDate(e.pinSentAt)}`}</p>
          {manage && <button type="button" className="btn btn-outline btn-sm mt-2 bg-base-100" onClick={() => onAction({ type: "resendPin" })}>ส่งลิงก์ตั้ง PIN อีกครั้ง</button>}
        </Box>
      )}

      {buttons.length > 0 && <div className="flex flex-wrap gap-2">{buttons}</div>}
      {!manage && !r && <p className="text-sm text-muted">ดูได้อย่างเดียว HR เป็นผู้จัดการข้อมูลพนักงาน</p>}

      {confirm === "suspend" && (
        <ConfirmDialog
          tone="warning"
          title={`พักงาน${name}?`}
          consequences={[
            "ปิดบัญชีลงเวลาทันที จนกว่า HR จะเปิดกลับ",
            ...(e.type === "temp" ? ["ช่วงจ้างยังนับต่อ ถ้าเลยวันสิ้นสุดระหว่างพักงาน ต้องจ้างซ้ำ"] : []),
            "ประวัติการลงเวลายังอยู่ครบ",
          ]}
          confirmLabel="พักงาน"
          reasonLabel="เหตุผล"
          reasonPlaceholder="ตัวอย่าง ขาดงาน 3 วันติดกันโดยไม่แจ้ง"
          showErrors={showErrors}
          onCancel={() => setConfirm(undefined)}
          onConfirm={(reason) => { setConfirm(undefined); onAction({ type: "suspend", reason }); }}
        />
      )}
      {confirm === "terminate" && (
        <ConfirmDialog
          title={`เลิกจ้าง${name}?`}
          consequences={[
            "ปิดบัญชีลงเวลาถาวร ย้อนกลับไม่ได้",
            ...(r ? [`คำขอ${KIND[r.kind]}ที่รออนุมัติจะถูกยกเลิก`] : []),
            "ประวัติการลงเวลาและค่าแรงยังเก็บไว้",
          ]}
          confirmLabel="เลิกจ้าง"
          reasonLabel="เหตุผล"
          reasonPlaceholder="ตัวอย่าง ทอนเงินไม่ครบซ้ำหลายครั้ง"
          showErrors={showErrors}
          onCancel={() => setConfirm(undefined)}
          onConfirm={(reason) => { setConfirm(undefined); onAction({ type: "terminate", reason }); }}
        />
      )}
    </div>
  );
}
