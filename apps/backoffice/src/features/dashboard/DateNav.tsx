"use client";

import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { th } from "react-day-picker/locale";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "../shell/icons";
import { addDays, thaiDate } from "./thaiDate";
import "./DateNav.css";

const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Step a day back or forward, pick any past date from a month calendar, or jump back to today. No future dates. */
export function DateNav({
  date, today, onChange, initialOpen = false,
}: { date: string; today: string; onChange?: (date: string) => void; /** Stories only. */ initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const root = useRef<HTMLDivElement>(null);
  const isToday = date === today;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="flex items-center gap-2">
      {!isToday && (
        <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={() => onChange?.(today)}>
          กลับไปวันนี้
        </button>
      )}
      <div ref={root} className="relative">
        <div className="join">
          <button type="button" className="btn btn-sm join-item" aria-label="วันก่อนหน้า" onClick={() => onChange?.(addDays(date, -1))}>
            <ChevronLeftIcon className="size-4" />
          </button>
          <button
            type="button"
            className="btn btn-sm join-item min-w-52 gap-2 font-medium"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={`เลือกวันที่ ตอนนี้ ${thaiDate(date)}`}
            onClick={() => setOpen((o) => !o)}
          >
            <CalendarIcon className="size-4 text-muted" />
            {isToday ? `วันนี้ · ${thaiDate(date)}` : thaiDate(date)}
          </button>
          <button type="button" className="btn btn-sm join-item" aria-label="วันถัดไป" disabled={isToday} onClick={() => onChange?.(addDays(date, 1))}>
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
        {open && (
          <div role="dialog" aria-label="เลือกวันที่" className="absolute right-0 z-30 mt-2 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg">
            <DayPicker
              className="react-day-picker date-picker"
              mode="single"
              locale={th}
              required
              autoFocus
              showOutsideDays
              selected={toDate(date)}
              defaultMonth={toDate(date)}
              today={toDate(today)}
              endMonth={toDate(today)}
              disabled={{ after: toDate(today) }}
              formatters={{ formatCaption: (m) => `${MONTHS[m.getMonth()]} ${m.getFullYear() + 543}` }}
              onSelect={(d) => { if (d) { onChange?.(toIso(d)); setOpen(false); } }}
              footer={
                <div className="flex justify-end">
                  <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={() => { onChange?.(today); setOpen(false); }}>
                    วันนี้
                  </button>
                </div>
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
