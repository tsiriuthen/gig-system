"use client";

import { useState } from "react";
import { LEAVE_LABEL, type LeaveType } from "../employees/types";
import { card } from "./Dialog";
import { LEGAL_MIN, dateLabel, quotaErrors, type Quotas } from "./types";

const TYPES: LeaveType[] = ["sick", "personal", "vacation"];
const NOTE: Record<LeaveType, string> = {
  sick: "ต่อปี",
  personal: "ต่อปี",
  vacation: "ต่อปี หลังทำงานครบ 1 ปี",
};

/** Leave days a year for permanent staff (R10-Q6, R10-Q8). Temporary staff have no quota (R10-Q9). */
export function LeaveSection({
  today, quotas, updated, initialDraft, showErrors = false, onSave,
}: {
  today: string;
  quotas: Quotas;
  updated?: { at: string; by: string };
  initialDraft?: Record<LeaveType, string>;
  showErrors?: boolean;
  onSave: (q: Quotas, toast: string) => void;
}) {
  const toDraft = (q: Quotas) => Object.fromEntries(TYPES.map((t) => [t, String(q[t])])) as Record<LeaveType, string>;
  const [draft, setDraft] = useState(initialDraft ?? toDraft(quotas));
  const [tried, setTried] = useState(showErrors);
  const errors = quotaErrors(draft);
  const changed = TYPES.some((t) => draft[t].trim() !== String(quotas[t]));

  return (
    <section aria-labelledby="leave-title" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="leave-title" className="text-lg font-semibold">วันลาของพนักงานประจำ</h2>
        <p className="text-sm text-muted">ใช้กับทุกสาขา พนักงานชั่วคราวลาได้ ไม่มีโควตา และไม่ได้ค่าแรงวันลา</p>
      </div>

      <form noValidate aria-label="โควตาวันลา" className={`${card} max-w-2xl space-y-4 p-5`}
        onSubmit={(ev) => {
          ev.preventDefault();
          setTried(true);
          if (TYPES.some((t) => errors[t])) return;
          const q = Object.fromEntries(TYPES.map((t) => [t, Number(draft[t])])) as Quotas;
          onSave(q, "บันทึกโควตาวันลาแล้ว มีผลกับการนับวันลาของปีนี้ทันที");
          setTried(false);
        }}>
        <table className="table">
          <thead><tr className="border-base-300 text-muted"><th>ประเภท</th><th>วันต่อปี</th><th>ขั้นต่ำตามกฎหมาย</th></tr></thead>
          <tbody>
            {TYPES.map((t) => {
              const err = tried ? errors[t] : "";
              return (
                <tr key={t} className="border-base-300 align-top">
                  <td className="pt-4 font-medium">{LEAVE_LABEL[t]}<div className="text-xs font-normal text-muted">{NOTE[t]}</div></td>
                  <td>
                    <label className="flex items-center gap-2">
                      <span className="sr-only">{LEAVE_LABEL[t]} วันต่อปี</span>
                      <input inputMode="numeric" className={`input input-sm w-24 tabular-nums ${err ? "input-error" : ""}`} value={draft[t]} onChange={(e) => setDraft({ ...draft, [t]: e.target.value })} />
                      <span className="text-sm text-muted">วัน</span>
                    </label>
                    {err && <span className="mt-1 block text-sm text-red-700">{err}</span>}
                  </td>
                  <td className="pt-4 tabular-nums text-muted">{LEGAL_MIN[t]} วัน</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-xs text-muted">
            นับเฉพาะวันที่มีกะ {updated && <>· แก้ล่าสุด {dateLabel(updated.at, today)} โดย {updated.by}</>}
          </p>
          {changed && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(toDraft(quotas)); setTried(false); }}>คืนค่าเดิม</button>}
          <button type="submit" className="btn btn-primary btn-sm" disabled={!changed}>บันทึก</button>
        </div>
      </form>
    </section>
  );
}
