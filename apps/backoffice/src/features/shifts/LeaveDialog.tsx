"use client";

import { useEffect, useState } from "react";
import { thaiDate } from "../dashboard/thaiDate";
import { XIcon } from "../shell/icons";
import { LeaveForm, LeaveQuota, leaveRange, type NewLeave } from "../employees/LeaveSection";
import { LEAVE_LABEL, fullName, leaveDays, leaveOn, timeLabel, type Employee } from "../employees/types";

/**
 * Opened from a cell on the shifts page (R11-Q1): record leave starting that day, or see and cancel the leave already there.
 * Leave told in advance is recorded the same way, from a future week; the end date covers several days.
 */
export function LeaveDialog({
  employee: e, date, today, initialDraft, showErrors, initialConfirm = false, onAdd, onCancelLeave, onClose,
}: {
  employee: Employee;
  date: string;
  today: string;
  initialDraft?: Partial<NewLeave>;
  showErrors?: boolean;
  initialConfirm?: boolean;
  onAdd: (l: NewLeave) => void;
  onCancelLeave: (id: string) => void;
  onClose: () => void;
}) {
  const leave = leaveOn(e, date);
  const [confirm, setConfirm] = useState(initialConfirm);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-6" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="leave-dialog-title" className="w-full max-w-lg space-y-4 rounded-box bg-base-100 p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="leave-dialog-title" className="text-lg font-semibold">{leave ? LEAVE_LABEL[leave.type] : "บันทึกลา"} · {fullName(e)}</h2>
            <p className="text-sm text-muted">{thaiDate(date)} · กะ <span className="tabular-nums">{timeLabel(e.shift)}</span> · {e.code}</p>
          </div>
          <button type="button" aria-label="ปิด" className="btn btn-ghost btn-sm btn-square" onClick={onClose}>
            <XIcon className="size-4" />
          </button>
        </div>

        <LeaveQuota employee={e} today={today} />

        {leave ? (
          <div className="space-y-3">
            <dl className="space-y-1 text-sm">
              <div className="flex gap-3"><dt className="w-20 text-muted">ช่วงวัน</dt><dd>{leaveRange(leave)} · {leaveDays(e, leave.start, leave.end)} วัน</dd></div>
              {leave.note && <div className="flex gap-3"><dt className="w-20 text-muted">หมายเหตุ</dt><dd>{leave.note}</dd></div>}
              <div className="flex gap-3"><dt className="w-20 text-muted">บันทึกโดย</dt><dd>{leave.by} · {thaiDate(leave.at)}</dd></div>
            </dl>
            {confirm ? (
              <div role="alert" className="flex flex-wrap items-center gap-2 rounded-box bg-red-50 p-3 text-sm text-red-800">
                <span className="mr-auto">ยกเลิกวันลานี้ทั้งช่วง กะของวันเหล่านั้นจะกลับมา</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(false)}>ไม่</button>
                <button type="button" className="btn btn-sm border-0 bg-red-600 text-white hover:bg-red-700" onClick={() => onCancelLeave(leave.id)}>ยกเลิกวันลา</button>
              </div>
            ) : (
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>ปิด</button>
                <button type="button" className="btn btn-outline btn-sm border-red-300 text-red-700" onClick={() => setConfirm(true)}>ยกเลิกวันลา</button>
              </div>
            )}
          </div>
        ) : (
          <LeaveForm
            employee={e}
            today={today}
            bordered={false}
            initialDraft={{ start: date, end: date, ...initialDraft }}
            showErrors={showErrors}
            onSave={onAdd}
            onCancel={onClose}
          />
        )}
      </div>
    </div>
  );
}
