"use client";

import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { th } from "react-day-picker/locale";
import { CalendarIcon } from "./icons";
import { thaiCaption, toDate, toIso } from "./calendar";
import { thaiDate } from "../dashboard/thaiDate";
import "./date-picker.css";

/** A date input that opens the same Thai month calendar as the Dashboard (Buddhist year). Value is "YYYY-MM-DD" or "". */
export function DateField({
  value, onChange, label, min, max, today, invalid = false, align = "left", placeholder = "เลือกวันที่", size, clearLabel, initialOpen = false,
}: {
  value: string;
  onChange: (iso: string) => void;
  /** Accessible name, e.g. "วันเริ่ม". */
  label: string;
  min?: string;
  max?: string;
  /** Marked on the calendar. */
  today?: string;
  invalid?: boolean;
  /** Which edge the calendar lines up with; use "right" for a field on the right of a row. */
  align?: "left" | "right";
  placeholder?: string;
  /** "sm" to line up with other small filter fields. */
  size?: "sm";
  /** Adds a button under the calendar that clears the value, e.g. "ทุกวัน". */
  clearLabel?: string;
  /** Stories only. */
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Only this calendar closes, not a drawer around it.
      e.stopImmediatePropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey, true); };
  }, [open]);

  // "วันนี้" only when today may be picked.
  const todayOk = !!today && (!min || today >= min) && (!max || today <= max);
  const disabled = [...(min ? [{ before: toDate(min) }] : []), ...(max ? [{ after: toDate(max) }] : [])];

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        className={`input w-full justify-start gap-2 text-left ${size === "sm" ? "input-sm" : ""} ${invalid ? "input-error" : ""}`}
        aria-label={`${label}${value ? ` ${thaiDate(value)}` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <CalendarIcon className="size-4 shrink-0 text-muted" />
        {value ? <span className="truncate">{thaiDate(value)}</span> : <span className="text-muted">{placeholder}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label={label} className={`absolute z-30 mt-2 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg ${align === "right" ? "right-0" : "left-0"}`}>
          <DayPicker
            className="react-day-picker date-picker"
            mode="single"
            locale={th}
            autoFocus
            showOutsideDays
            selected={value ? toDate(value) : undefined}
            defaultMonth={toDate(value || min || today || toIso(new Date()))}
            today={today ? toDate(today) : undefined}
            startMonth={min ? toDate(min) : undefined}
            endMonth={max ? toDate(max) : undefined}
            disabled={disabled}
            formatters={{ formatCaption: thaiCaption }}
            onSelect={(d) => { if (d) { onChange(toIso(d)); setOpen(false); button.current?.focus(); } }}
            footer={(todayOk || (clearLabel && value)) && (
              <div className="flex justify-end gap-1">
                {clearLabel && value && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { onChange(""); setOpen(false); button.current?.focus(); }}>{clearLabel}</button>
                )}
                {todayOk && (
                  <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={() => { onChange(today); setOpen(false); button.current?.focus(); }}>วันนี้</button>
                )}
              </div>
            )}
          />
        </div>
      )}
    </div>
  );
}
