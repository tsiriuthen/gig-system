"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { XIcon } from "../shell/icons";
import type { Role } from "../shell/nav";
import { thaiDate, thaiShortDate } from "../dashboard/thaiDate";
import { TYPE_LABEL } from "../employees/types";
import type { EntryAction } from "./actions";
import { EntryBadges } from "./EntryBadges";
import {
  METHOD_LABEL, breakMinutes, canDecide, canEdit, counts, fullName, hoursLabel, lateBy, needsAdjust, roundQuarter, worked,
  type TimeEntry,
} from "./types";

export type EntryPanelMode = "edit" | "reject";

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex gap-4">
    <dt className="w-24 shrink-0 text-muted">{label}</dt>
    <dd className="min-w-0">{children}</dd>
  </div>
);

const Note = ({ tone = "muted", children }: { tone?: "muted" | "amber"; children: React.ReactNode }) => (
  <p className={`rounded-box px-4 py-3 text-sm ${tone === "amber" ? "bg-amber-50 text-amber-950" : "bg-base-200 text-muted"}`}>{children}</p>
);

/** Slides in from the right over the table (layout A). */
export function EntryDrawer({
  entry: e, siteName, threshold, locked, role, userName, siteIds, onAction, onClose, initialMode, showErrors,
}: {
  entry: TimeEntry;
  siteName: string;
  threshold: number;
  locked: boolean;
  role: Role;
  userName: string;
  siteIds: string[];
  onAction: (a: EntryAction) => void;
  onClose: () => void;
  initialMode?: EntryPanelMode;
  showErrors?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.focus();
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [e.id, onClose]);

  const mins = worked(e.in, e.out, e.breaks);
  const late = lateBy(e, threshold);
  const brk = breakMinutes(e.breaks);

  return (
    <div className="absolute inset-0 z-40">
      <div className="absolute inset-0 bg-base-content/20" aria-hidden="true" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-title"
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex w-[520px] flex-col bg-base-100 shadow-2xl outline-none"
      >
        <header className="flex items-start gap-3 border-b border-base-300 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs text-muted tabular-nums">{e.employeeCode} · {TYPE_LABEL[e.employeeType]}</p>
            <h2 id="entry-title" className="text-lg font-semibold">
              {fullName(e)}
              {e.nickname && <span className="font-normal text-muted"> ({e.nickname})</span>}
            </h2>
            <p className="text-sm">{thaiDate(e.date)} · {siteName}</p>
            <div className="mt-1.5"><EntryBadges entry={e} threshold={threshold} /></div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm btn-square ml-auto shrink-0" aria-label="ปิด" onClick={onClose}>
            <XIcon className="size-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <section aria-labelledby="entry-times" className="px-6 py-5">
            <h3 id="entry-times" className="mb-3 font-semibold">เวลา</h3>
            <dl className="space-y-3 text-sm">
              <Row label="กะ">{e.shift ? `${e.shift.start}–${e.shift.end}` : <span className="text-muted">ไม่มีกะวันนี้</span>}</Row>
              <Row label="เข้างาน">
                <span className="font-medium tabular-nums">{e.in}</span>
                <span className="text-muted"> · {METHOD_LABEL[e.inMethod]}</span>
                {late > 0 && <span className="block text-orange-800">ช้ากว่ากะ {late} นาที (เกณฑ์สาขา {threshold} นาที)</span>}
              </Row>
              <Row label="ออกงาน">
                {e.out ? (
                  <>
                    <span className="font-medium tabular-nums">{e.out}</span>
                    {e.outMethod && <span className="text-muted"> · {METHOD_LABEL[e.outMethod]}</span>}
                    {e.status === "auto_closed" && <span className="block text-red-700">ไม่ได้ลงเวลาออก ระบบปิดให้ 4 ชั่วโมงหลังจบกะ</span>}
                  </>
                ) : <span className="text-muted">ยังไม่ออกงาน</span>}
              </Row>
              <Row label="พักเบรก">
                {e.breaks.length === 0 ? <span className="text-muted">ไม่มี</span> : (
                  <>
                    {e.breaks.map((b) => <span key={b.start} className="block tabular-nums">{b.start}–{b.end}</span>)}
                    <span className="text-muted">รวม {hoursLabel(brk)}</span>
                  </>
                )}
              </Row>
              <Row label="ชั่วโมง">
                {mins === undefined ? <span className="text-muted">ยังไม่ออกงาน</span> : (
                  <>
                    <span className="font-medium tabular-nums">{hoursLabel(mins)}</span>
                    {e.employeeType === "temp" && !counts(e) && <span className="text-muted"> · {e.status === "rejected" ? "ไม่นับ" : "ยังไม่นับ"}</span>}
                  </>
                )}
              </Row>
            </dl>
          </section>

          <div className="border-t border-base-300 bg-base-200/50 px-6 py-5">
            <EntryActions
              key={`${e.id}-${e.history.length}`}
              entry={e}
              locked={locked}
              role={role}
              userName={userName}
              siteIds={siteIds}
              onAction={onAction}
              initialMode={initialMode}
              showErrors={showErrors}
            />
          </div>

          <section aria-labelledby="entry-history" className="px-6 py-5">
            <h3 id="entry-history" className="mb-3 font-semibold">ประวัติการแก้ไข</h3>
            {e.history.length === 0 ? <p className="text-sm text-muted">ยังไม่มีการแก้ไข</p> : (
              <ol className="space-y-3 text-sm">
                {e.history.map((h, i) => (
                  <li key={i} className="border-l-2 border-base-300 pl-3">
                    <p>{h.text}</p>
                    {h.reason && <p className="text-muted">เหตุผล: {h.reason}</p>}
                    <p className="text-xs text-muted">{h.by} · {thaiShortDate(h.at)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function EntryActions({
  entry: e, locked, role, userName, siteIds, onAction, initialMode, showErrors = false,
}: {
  entry: TimeEntry;
  locked: boolean;
  role: Role;
  userName: string;
  siteIds: string[];
  onAction: (a: EntryAction) => void;
  initialMode?: EntryPanelMode;
  showErrors?: boolean;
}) {
  const [mode, setMode] = useState<EntryPanelMode | undefined>(initialMode);
  const p = e.pending;
  const permanent = e.employeeType === "permanent";

  if (locked) return <Note>อนุมัติค่าแรงเดือนนี้ของสาขานี้แล้ว แก้ไม่ได้</Note>;
  if (e.status === "open") return <Note>ยังทำงานอยู่ {permanent ? "" : "ปรับเวลาได้หลังออกงาน"}</Note>;
  if (p?.kind === "offsite") {
    return (
      <Note tone="amber">
        ลงเวลาด้วยคำขอนอกสถานที่ ยังไม่มีใครตัดสิน ตัดสินได้ที่หน้า<Link href="/offsite" className="link">คำขอนอกสถานที่</Link>
      </Note>
    );
  }

  if (p?.kind === "noShift") {
    const decidable = canDecide(role, userName, siteIds, e);
    return (
      <div className="space-y-3">
        <Note tone="amber">ลงเวลาในวันที่ไม่มีกะ อนุมัติแล้วใช้ประกอบการขออนุมัติทำงานนอกเวลา (OT)</Note>
        {!decidable ? (
          <Note>{e.employeeUser === userName ? "รายการของคุณเอง รอผู้บริหารคนอื่นในทีมหรือ HR อนุมัติ" : "รอผู้บริหารสาขานี้หรือ HR อนุมัติ"}</Note>
        ) : mode === "reject" ? (
          <ReasonForm
            label="เหตุผลที่ไม่อนุมัติ"
            placeholder="เช่น วันนี้ไม่ได้ให้เข้างาน"
            submit="ไม่อนุมัติ"
            showErrors={showErrors}
            onCancel={() => setMode(undefined)}
            onSubmit={(reason) => onAction({ type: "reject", reason })}
          />
        ) : (
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setMode("reject")}>ไม่อนุมัติ</button>
            <button type="button" className="btn btn-primary" onClick={() => onAction({ type: "approve" })}>อนุมัติ</button>
          </div>
        )}
      </div>
    );
  }

  if (permanent) {
    return (
      <div className="space-y-3">
        {e.status === "rejected" && e.rejectedNote && <Note>ไม่อนุมัติ: {e.rejectedNote}</Note>}
        <Note>พนักงานประจำรับเงินเดือนรายเดือน ไม่ต้องปรับเวลา เวลานี้ใช้ดูการเข้างาน</Note>
      </div>
    );
  }

  if (!canEdit(role, siteIds, e)) return null;

  if (mode === "edit") {
    return <EditForm entry={e} showErrors={showErrors} onCancel={() => setMode(undefined)} onSave={(a) => onAction(a)} />;
  }

  const waiting = needsAdjust(e);
  return (
    <div className="space-y-3">
      {e.status === "rejected" && e.rejectedNote && <Note>ไม่อนุมัติ: {e.rejectedNote} ถ้าตัดสินผิด ปรับเวลาแล้วรายการจะนับชั่วโมง</Note>}
      {e.siteSwitch && e.status !== "edited" && <Note tone="amber">สแกนเข้างานที่สาขาอื่นโดยไม่ได้ออกงานที่นี่ ระบบปิดรายการนี้ด้วยเวลาที่สแกนที่สาขาใหม่</Note>}
      {waiting && <Note>ปรับเวลาหรือยืนยันเวลาก่อนอนุมัติค่าแรงของเดือนนี้</Note>}
      <div className="flex justify-end gap-2">
        {waiting && e.status !== "auto_closed" && (
          <button type="button" className="btn btn-ghost" onClick={() => onAction({ type: "confirm" })}>เวลาถูกต้อง</button>
        )}
        <button type="button" className={`btn ${waiting ? "btn-primary" : "btn-outline"}`} onClick={() => setMode("edit")}>
          {e.status === "edited" ? "ปรับเวลาอีกครั้ง" : "ปรับเวลา"}
        </button>
      </div>
    </div>
  );
}

function ReasonForm({
  label, placeholder, submit, showErrors, onCancel, onSubmit,
}: {
  label: string;
  placeholder: string;
  submit: string;
  showErrors: boolean;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(showErrors);
  const missing = reason.trim() === "";
  return (
    <form noValidate className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); setTried(true); if (!missing) onSubmit(reason.trim()); }}>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">{label} <span className="text-red-700" aria-hidden="true">*</span></span>
        <textarea
          className={`textarea w-full ${tried && missing ? "textarea-error" : ""}`}
          rows={3}
          maxLength={500}
          placeholder={placeholder}
          value={reason}
          autoFocus
          aria-invalid={tried && missing}
          onChange={(ev) => setReason(ev.target.value)}
        />
        {tried && missing && <span className="mt-1 block text-sm text-red-700">ใส่เหตุผล</span>}
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>ยกเลิก</button>
        <button type="submit" className="btn btn-primary">{submit}</button>
      </div>
    </form>
  );
}

const ROUNDED = "ปรับเป็นเลขกลม";

function EditForm({
  entry: e, showErrors, onCancel, onSave,
}: {
  entry: TimeEntry;
  showErrors: boolean;
  onCancel: () => void;
  onSave: (a: EntryAction) => void;
}) {
  const [inT, setIn] = useState(e.in);
  const [outT, setOut] = useState(e.out ?? "");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(showErrors);

  const errors = {
    time: !inT || !outT ? "ใส่เวลาเข้าและออก" : inT === outT ? "เวลาออกต้องไม่เท่ากับเวลาเข้า" : inT === e.in && outT === e.out ? "เวลายังเหมือนเดิม" : "",
    reason: reason.trim() === "" ? "ใส่เหตุผล" : "",
  };
  const ok = !errors.time && !errors.reason;
  const before = worked(e.in, e.out, e.breaks);
  const after = inT && outT ? worked(inT, outT, e.breaks) : undefined;
  const roundable = (!!inT && roundQuarter(inT) !== inT) || (!!outT && roundQuarter(outT) !== outT);

  const round = () => {
    if (inT) setIn(roundQuarter(inT));
    if (outT) setOut(roundQuarter(outT));
    if (reason.trim() === "") setReason(ROUNDED);
  };

  return (
    <form
      noValidate
      aria-label="ปรับเวลา"
      className="space-y-4"
      onSubmit={(ev) => { ev.preventDefault(); setTried(true); if (ok) onSave({ type: "edit", in: inT, out: outT, reason: reason.trim() }); }}
    >
      <div className="flex items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">เข้างาน</span>
          <input type="time" className={`input w-32 tabular-nums ${tried && errors.time ? "input-error" : ""}`} value={inT} onChange={(ev) => setIn(ev.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">ออกงาน</span>
          <input type="time" className={`input w-32 tabular-nums ${tried && errors.time ? "input-error" : ""}`} value={outT} onChange={(ev) => setOut(ev.target.value)} />
        </label>
        <button type="button" className="btn btn-outline" disabled={!roundable} onClick={round}>ปัดเป็นเลขกลม</button>
      </div>
      {tried && errors.time && <p className="text-sm text-red-700">{errors.time}</p>}
      <p className="text-sm text-muted">
        ปัดไปที่ 15 นาทีที่ใกล้ที่สุด ข้ามเที่ยงคืนนับเป็นวันถัดไป
      </p>

      <p className="text-sm">
        ชั่วโมง <span className="tabular-nums">{before === undefined ? "–" : hoursLabel(before)}</span>
        {" → "}
        <span className="font-medium tabular-nums">{after === undefined ? "–" : hoursLabel(after)}</span>
        {e.breaks.length > 0 && <span className="text-muted"> (หักเบรก {hoursLabel(breakMinutes(e.breaks))})</span>}
      </p>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">เหตุผล <span className="text-red-700" aria-hidden="true">*</span></span>
        <textarea
          className={`textarea w-full ${tried && errors.reason ? "textarea-error" : ""}`}
          rows={2}
          maxLength={500}
          placeholder="เช่น ลืมลงเวลาออก ออกจริง 16:00"
          value={reason}
          aria-invalid={tried && !!errors.reason}
          onChange={(ev) => setReason(ev.target.value)}
        />
        {tried && errors.reason && <span className="mt-1 block text-sm text-red-700">{errors.reason}</span>}
      </label>

      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>ยกเลิก</button>
        <button type="submit" className="btn btn-primary">บันทึก</button>
      </div>
    </form>
  );
}
