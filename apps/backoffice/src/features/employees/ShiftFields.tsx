"use client";

import { DAY_LABELS } from "../applicants/types";
import { TIMES, overnight, type Shift } from "./types";

/** Working days and the same in and out time for each (intake C1). Controlled; check with `shiftErrors`. */
export function ShiftFields({
  value, onChange, errors,
}: {
  value: Shift;
  onChange: (s: Shift) => void;
  errors: { days: string; time: string };
}) {
  const toggle = (d: number) =>
    onChange({ ...value, days: value.days.includes(d) ? value.days.filter((x) => x !== d) : [...value.days, d].sort((a, b) => a - b) });

  return (
    <div className="space-y-3">
      <div>
        <span className="mb-1 block text-sm font-medium">วันทำงาน <span className="text-red-700" aria-hidden="true">*</span></span>
        <div role="group" aria-label="วันทำงาน" className="flex flex-wrap gap-1.5">
          {DAY_LABELS.map((label, d) => {
            const on = value.days.includes(d);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                className={`btn btn-sm w-11 ${on ? "btn-primary" : "btn-outline border-base-300 font-normal"}`}
                onClick={() => toggle(d)}
              >
                {label}
              </button>
            );
          })}
        </div>
        {errors.days && <span className="mt-1 block text-sm text-red-700">{errors.days}</span>}
      </div>

      <div>
        <span className="mb-1 block text-sm font-medium">เวลา <span className="text-red-700" aria-hidden="true">*</span></span>
        <div className="flex items-center gap-2">
          <select aria-label="เวลาเข้า" className={`select select-sm w-28 ${errors.time ? "select-error" : ""}`} value={value.start} onChange={(e) => onChange({ ...value, start: e.target.value })}>
            {TIMES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <span className="text-muted">ถึง</span>
          <select aria-label="เวลาออก" className={`select select-sm w-28 ${errors.time ? "select-error" : ""}`} value={value.end} onChange={(e) => onChange({ ...value, end: e.target.value })}>
            {[...TIMES.slice(1), "24:00"].map((t) => <option key={t}>{t}</option>)}
          </select>
          {!errors.time && overnight(value) && value.start !== value.end && <span className="text-sm text-muted">ออกงานวันถัดไป</span>}
        </div>
        {errors.time && <span className="mt-1 block text-sm text-red-700">{errors.time}</span>}
      </div>
    </div>
  );
}
