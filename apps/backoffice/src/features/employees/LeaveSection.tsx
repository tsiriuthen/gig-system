"use client";

import { useState } from "react";
import { thaiDate } from "../dashboard/thaiDate";
import { DateField } from "../shell/DateField";
import { IconButton } from "../shell/IconButton";
import { XIcon } from "../shell/icons";
import {
  LEAVE_LABEL, leaveDays, leaveQuota, leaveUsed,
  type Employee, type Leave, type LeaveType,
} from "./types";

const TYPES: LeaveType[] = ["sick", "personal", "vacation"];

export type NewLeave = Omit<Leave, "id" | "by" | "at">;

/** Problems with a new leave; empty strings when it can be saved (employees.md, วันลา). */
export function leaveErrors(e: Employee, l: NewLeave, today: string) {
  const out = { start: "", end: "", type: "" };
  if (!l.start) out.start = "เลือกวันเริ่ม";
  if (!l.end) out.end = "เลือกวันสิ้นสุด";
  if (!l.start || !l.end) return out;
  if (l.end < l.start) { out.end = "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม"; return out; }
  if (e.leaves?.some((x) => x.start <= l.end && l.start <= x.end)) { out.start = "ช่วงนี้ซ้อนกับวันลาที่บันทึกไว้แล้ว"; return out; }
  if (e.type === "temp" && !e.terms.some((t) => t.start <= l.start && l.end <= t.end)) {
    out.start = "ลาได้เฉพาะวันในช่วงจ้าง";
    return out;
  }
  const days = leaveDays(e, l.start, l.end);
  if (days === 0) { out.end = "ไม่มีกะในช่วงนี้ ไม่ต้องบันทึกลา"; return out; }
  const quota = leaveQuota(e, today);
  if (quota) {
    const left = quota[l.type] - leaveUsed(e, today)[l.type];
    if (quota[l.type] === 0) out.type = "พักร้อนได้หลังทำงานครบ 1 ปี";
    else if (days > left) out.type = `${LEAVE_LABEL[l.type]}เหลือ ${left} วัน ลานี้นับ ${days} วัน`;
  }
  return out;
}

export const leaveRange = (l: Pick<Leave, "start" | "end">) => (l.start === l.end ? thaiDate(l.start) : `${thaiDate(l.start)} – ${thaiDate(l.end)}`);

/** This year's balance per type for permanent staff; a note for temporary staff (R10-Q8, R10-Q9). */
export function LeaveQuota({ employee: e, today }: { employee: Employee; today: string }) {
  const quota = leaveQuota(e, today);
  const used = leaveUsed(e, today);
  if (!quota) return <p className="text-sm text-muted">พนักงานชั่วคราวลาได้ ไม่มีโควตา และไม่ได้ค่าแรงวันที่ลา</p>;
  return (
    <div className="grid grid-cols-3 gap-3">
      {TYPES.map((t) => (
        <div key={t} className="rounded-box bg-base-200 px-4 py-3">
          <p className="text-xs text-muted">{LEAVE_LABEL[t]}</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {quota[t] === 0 ? <span className="text-base font-normal text-muted">ยังไม่มีสิทธิ์</span> : <>เหลือ {quota[t] - used[t]} <span className="text-sm font-normal text-muted">/ {quota[t]} วัน</span></>}
          </p>
          {quota[t] === 0 && <p className="text-xs text-muted">ได้หลังทำงานครบ 1 ปี</p>}
        </div>
      ))}
    </div>
  );
}

/** Form to record one leave; used on the employee page and the shifts page (R11-Q1). */
export function LeaveForm({
  employee: e, today, initialDraft, showErrors = false, bordered = true, onSave, onCancel,
}: {
  employee: Employee;
  today: string;
  initialDraft?: Partial<NewLeave>;
  showErrors?: boolean;
  bordered?: boolean;
  onSave: (l: NewLeave) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<NewLeave>({ type: "sick", start: "", end: "", note: "", ...initialDraft });
  const [tried, setTried] = useState(showErrors);
  const errors = leaveErrors(e, draft, today);
  const shown = tried ? errors : { start: "", end: "", type: "" };
  const days = draft.start && draft.end && draft.end >= draft.start ? leaveDays(e, draft.start, draft.end) : 0;

  return (
    <form
      aria-label="บันทึกลา"
      noValidate
      className={`space-y-3 ${bordered ? "rounded-box border border-base-300 p-4" : ""}`}
      onSubmit={(ev) => {
        ev.preventDefault();
        setTried(true);
        if (!errors.start && !errors.end && !errors.type) onSave({ ...draft, note: draft.note?.trim() || undefined });
      }}
    >
      <fieldset>
        <legend className="mb-1 text-sm">ประเภท</legend>
        <div className="join">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={draft.type === t}
              className={`btn join-item btn-sm ${draft.type === t ? "btn-primary" : "btn-outline border-base-300"}`}
              onClick={() => setDraft({ ...draft, type: t })}
            >
              {LEAVE_LABEL[t]}
            </button>
          ))}
        </div>
        {shown.type && <p className="mt-1 text-sm text-red-700">{shown.type}</p>}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="mb-1 block">วันเริ่ม</span>
          <DateField label="วันเริ่ม" value={draft.start} today={today} invalid={!!shown.start}
            onChange={(d) => setDraft({ ...draft, start: d, end: !draft.end || draft.end < d ? d : draft.end })} />
          {shown.start && <span className="mt-1 block text-red-700">{shown.start}</span>}
        </label>
        <label className="block text-sm">
          <span className="mb-1 block">วันสิ้นสุด</span>
          <DateField label="วันสิ้นสุด" value={draft.end} min={draft.start || undefined} today={today} invalid={!!shown.end} align="right"
            onChange={(d) => setDraft({ ...draft, end: d })} />
          {shown.end && <span className="mt-1 block text-red-700">{shown.end}</span>}
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block">หมายเหตุ <span className="text-muted">(ไม่บังคับ)</span></span>
        <input className="input input-sm w-full" value={draft.note ?? ""} onChange={(ev) => setDraft({ ...draft, note: ev.target.value })} placeholder="เช่น มีใบรับรองแพทย์" />
      </label>
      {days > 0 && <p className="text-sm text-muted">นับ {days} วัน เฉพาะวันที่มีกะ</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>ยกเลิก</button>
        <button type="submit" className="btn btn-primary btn-sm">บันทึกลา</button>
      </div>
    </form>
  );
}

/** Leave on the employee page: this year's balance, the list, and a form to record one (R10-Q4 – R10-Q9). */
export function LeaveSection({
  employee: e, today, canEdit, initialAdding = false, initialDraft, initialCancelId, showErrors = false, onAdd, onCancel,
}: {
  employee: Employee;
  today: string;
  canEdit: boolean;
  initialAdding?: boolean;
  initialDraft?: Partial<NewLeave>;
  initialCancelId?: string;
  showErrors?: boolean;
  onAdd: (l: NewLeave) => void;
  onCancel: (id: string) => void;
}) {
  const [adding, setAdding] = useState(initialAdding);
  const [cancelId, setCancelId] = useState(initialCancelId);
  const year = today.slice(0, 4);
  const list = [...(e.leaves ?? [])].filter((l) => l.end.startsWith(year) || l.start.startsWith(year)).sort((a, b) => b.start.localeCompare(a.start));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">วันลา ปี {Number(year) + 543}</h2>
        {canEdit && !adding && (
          <button type="button" className="btn btn-outline btn-primary btn-sm" onClick={() => setAdding(true)}>บันทึกลา</button>
        )}
      </div>

      <LeaveQuota employee={e} today={today} />

      {adding && (
        <LeaveForm
          employee={e}
          today={today}
          initialDraft={initialDraft}
          showErrors={showErrors}
          onSave={(l) => { onAdd(l); setAdding(false); }}
          onCancel={() => setAdding(false)}
        />
      )}

      {list.length === 0 ? (
        <p className="text-sm text-muted">ยังไม่มีวันลาในปีนี้</p>
      ) : (
        <ul className="divide-y divide-base-300 text-sm">
          {list.map((l) => {
            const past = l.end < today;
            return (
              <li key={l.id} className="flex items-center gap-3 py-2.5">
                <span className="badge badge-sm border-amber-200 bg-amber-100 text-amber-800">{LEAVE_LABEL[l.type]}</span>
                <div className="min-w-0 flex-1">
                  <p>{leaveRange(l)} <span className="text-muted">· {leaveDays(e, l.start, l.end)} วัน</span></p>
                  <p className="text-xs text-muted">{l.note ? `${l.note} · ` : ""}บันทึกโดย {l.by}{past ? " · ผ่านมาแล้ว" : ""}</p>
                </div>
                {canEdit && (cancelId === l.id ? (
                  <div className="flex items-center gap-1">
                    <span className="text-xs">ยกเลิกวันลานี้?</span>
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => setCancelId(undefined)}>ไม่</button>
                    <button type="button" className="btn btn-xs border-0 bg-red-600 text-white hover:bg-red-700" onClick={() => { setCancelId(undefined); onCancel(l.id); }}>ยกเลิกวันลา</button>
                  </div>
                ) : (
                  <IconButton label="ยกเลิกวันลา" icon={XIcon} tone="danger" onClick={() => setCancelId(l.id)} />
                ))}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
