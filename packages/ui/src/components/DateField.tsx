"use client";

import { useEffect, useRef, useState } from "react";
import { DayPicker, type MonthCaptionProps } from "react-day-picker";
import { th } from "react-day-picker/locale";
import { thaiCaption, thaiMonthName, thaiWeekdayDate, thaiYear, toDate, toIso } from "./calendar";

export interface DateFieldProps {
  /** "YYYY-MM-DD" or "". */
  value: string;
  onChange: (iso: string) => void;
  /** Accessible name, e.g. "วันเริ่ม". Leave it out when a <label htmlFor={id}> names the field. */
  label?: string;
  /** For a <label htmlFor>. */
  id?: string;
  describedBy?: string;
  min?: string;
  max?: string;
  /** Marked on the calendar. */
  today?: string;
  /** Month the calendar opens on when there is no value. Defaults to min, then today. */
  defaultMonth?: string;
  /** Month and year dropdowns in the heading, for dates far back such as a birthday. Needs min and max. */
  yearPicker?: boolean;
  /** How the chosen date reads in the field. Defaults to "อังคาร 2 ธ.ค. 2569". */
  format?: (iso: string) => string;
  invalid?: boolean;
  /** Which edge the calendar lines up with; use "right" for a field on the right of a row. */
  align?: "left" | "right";
  placeholder?: string;
  /** "sm" to line up with other small filter fields, "lg" for the tall inputs of the phone forms. */
  size?: "sm" | "lg";
  /** Adds a button under the calendar that clears the value, e.g. "ทุกวัน". */
  clearLabel?: string;
  /** Stories only. */
  initialOpen?: boolean;
}

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4 shrink-0 text-muted">
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);

const Chevron = ({ dir }: { dir: "down" | "left" | "right" }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4 shrink-0 opacity-60">
    <path d={dir === "down" ? "m6 9 6 6 6-6" : dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
  </svg>
);

const SHORT_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const firstOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

type View = "days" | "months" | "years";

/** A date input that opens a Thai month calendar (Buddhist year), the same one as the Backoffice Dashboard. */
export function DateField({
  value, onChange, label, id, describedBy, min, max, today, defaultMonth, yearPicker = false, format = thaiWeekdayDate,
  invalid = false, align = "left", placeholder = "เลือกวันที่", size, clearLabel, initialOpen = false,
}: DateFieldProps) {
  const startMonth = () => firstOf(toDate(value || defaultMonth || min || today || toIso(new Date())));
  const [open, setOpen] = useState(initialOpen);
  // Set when the calendar opens, so the clock is never read while rendering on the server.
  const [month, setMonth] = useState<Date | undefined>(() => (initialOpen ? startMonth() : undefined));
  const [view, setView] = useState<View>("days");
  // The month and year grids take the calendar's size, so the popup does not jump.
  const [panelSize, setPanelSize] = useState<{ width: number; height: number }>();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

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

  const toggle = () => {
    if (!open) { setMonth(startMonth()); setView("days"); }
    setOpen((o) => !o);
  };
  const pick = (iso: string) => { onChange(iso); setOpen(false); button.current?.focus(); };
  const show = (v: View) => {
    if (view === "days" && dialog.current) setPanelSize({ width: dialog.current.offsetWidth - 8, height: dialog.current.offsetHeight - 8 });
    setView(v);
  };
  // "วันนี้" only when today may be picked.
  const todayOk = !!today && (!min || today >= min) && (!max || today <= max);
  const disabled = [...(min ? [{ before: toDate(min) }] : []), ...(max ? [{ after: toDate(max) }] : [])];
  const sizeClass = size === "sm" ? "input-sm" : size === "lg" ? "h-13" : "";

  // Months the calendar can show; worked out only while it is open.
  const thisYear = open && (!min || !max) ? new Date().getFullYear() : 0;
  const firstMonth = min ? firstOf(toDate(min)) : new Date(thisYear - 100, 0, 1);
  const lastMonth = max ? firstOf(toDate(max)) : new Date(thisYear + 10, 11, 1);
  const clamp = (d: Date) => (d < firstMonth ? firstMonth : d > lastMonth ? lastMonth : d);
  const years = open ? Array.from({ length: lastMonth.getFullYear() - firstMonth.getFullYear() + 1 }, (_, i) => lastMonth.getFullYear() - i) : [];

  /** Heading with month and year buttons, in place of DayPicker's plain caption. */
  function Caption({ calendarMonth, ...rest }: MonthCaptionProps) {
    delete (rest as Partial<MonthCaptionProps>).displayIndex;
    const m = calendarMonth.date;
    return (
      <div {...rest}>
        <div className="flex items-center gap-0.5">
          <button type="button" className="btn btn-ghost btn-sm gap-1 px-2 font-semibold" aria-label={`เลือกเดือน ตอนนี้ ${thaiMonthName(m)}`} onClick={() => show("months")}>
            {thaiMonthName(m)}<Chevron dir="down" />
          </button>
          <button type="button" className="btn btn-ghost btn-sm gap-1 px-2 font-semibold tabular-nums" aria-label={`เลือกปี ตอนนี้ ${thaiYear(m)}`} onClick={() => show("years")}>
            {thaiYear(m)}<Chevron dir="down" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        id={id}
        type="button"
        className={`input w-full justify-start gap-2 text-left ${sizeClass} ${invalid ? "input-error" : ""}`}
        aria-label={label ? `${label}${value ? ` ${format(value)}` : ""}` : undefined}
        aria-describedby={describedBy}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
      >
        <CalendarIcon />
        {value ? <span className="truncate">{format(value)}</span> : <span className="text-muted">{placeholder}</span>}
      </button>
      {open && month && (
        <div ref={dialog} role="dialog" aria-label={label ?? placeholder} className={`absolute z-30 mt-2 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg ${align === "right" ? "right-0" : "left-0"}`}>
          {view === "days" && (
            <DayPicker
              className="react-day-picker date-picker"
              mode="single"
              locale={th}
              autoFocus
              showOutsideDays
              month={month}
              onMonthChange={setMonth}
              selected={value ? toDate(value) : undefined}
              today={today ? toDate(today) : undefined}
              startMonth={firstMonth}
              endMonth={lastMonth}
              disabled={disabled}
              components={yearPicker ? { MonthCaption: Caption } : undefined}
              formatters={{ formatCaption: thaiCaption }}
              labels={{ labelDayButton: (d) => thaiWeekdayDate(toIso(d)), labelGrid: (d) => thaiCaption(d) }}
              onSelect={(d) => { if (d) pick(toIso(d)); }}
              footer={(todayOk || (clearLabel && value)) && (
                <div className="flex justify-end gap-1">
                  {clearLabel && value && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => pick("")}>{clearLabel}</button>
                  )}
                  {todayOk && (
                    <button type="button" className="btn btn-ghost btn-sm text-primary" onClick={() => pick(today)}>วันนี้</button>
                  )}
                </div>
              )}
            />
          )}

          {view === "months" && (
            <div className="flex flex-col p-2" style={panelSize && { width: panelSize.width, minHeight: panelSize.height }}>
              <div className="mb-2 flex items-center justify-between">
                <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label="ปีก่อนหน้า" disabled={month.getFullYear() <= firstMonth.getFullYear()} onClick={() => setMonth(clamp(new Date(month.getFullYear() - 1, month.getMonth(), 1)))}>
                  <Chevron dir="left" />
                </button>
                <button type="button" className="btn btn-ghost btn-sm gap-1 px-2 font-semibold tabular-nums" aria-label={`เลือกปี ตอนนี้ ${thaiYear(month)}`} onClick={() => show("years")}>
                  {thaiYear(month)}<Chevron dir="down" />
                </button>
                <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label="ปีถัดไป" disabled={month.getFullYear() >= lastMonth.getFullYear()} onClick={() => setMonth(clamp(new Date(month.getFullYear() + 1, month.getMonth(), 1)))}>
                  <Chevron dir="right" />
                </button>
              </div>
              <div role="group" aria-label={`เดือนของปี ${thaiYear(month)}`} className="grid flex-1 grid-cols-3 gap-1">
                {SHORT_MONTHS.map((name, i) => {
                  const d = new Date(month.getFullYear(), i, 1);
                  const on = i === month.getMonth();
                  return (
                    <button
                      key={name}
                      type="button"
                      autoFocus={on}
                      disabled={d < firstMonth || d > lastMonth}
                      aria-pressed={on}
                      aria-label={thaiCaption(d)}
                      className={`btn btn-sm h-auto min-h-9 ${on ? "btn-primary" : "btn-ghost font-normal"}`}
                      onClick={() => { setMonth(d); setView("days"); }}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === "years" && (
            <YearGrid
              years={years}
              selected={month.getFullYear()}
              size={panelSize}
              onPick={(y) => { setMonth(clamp(new Date(y, month.getMonth(), 1))); setView("months"); }}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** Years newest first, scrolled so the current one is in view. */
function YearGrid({ years, selected, size, onPick }: { years: number[]; selected: number; size?: { width: number; height: number }; onPick: (year: number) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Scroll only the list, not the page around the popup.
    const box = list.current, btn = current.current;
    if (!box || !btn) return;
    box.scrollTop = btn.offsetTop - box.clientHeight / 2 + btn.offsetHeight / 2;
    btn.focus({ preventScroll: true });
  }, []);
  return (
    <div className="flex flex-col p-2" style={size && { width: size.width, height: size.height }}>
      <p className="mb-2 px-1 text-center text-sm font-semibold">เลือกปี (พ.ศ.)</p>
      <div ref={list} role="group" aria-label="ปี" className="relative grid min-h-0 flex-1 grid-cols-3 content-start gap-1 overflow-y-auto pr-1">
        {years.map((y) => {
          const on = y === selected;
          return (
            <button
              key={y}
              ref={on ? current : undefined}
              type="button"
              aria-pressed={on}
              className={`btn btn-sm tabular-nums ${on ? "btn-primary" : "btn-ghost font-normal"}`}
              onClick={() => onPick(y)}
            >
              {y + 543}
            </button>
          );
        })}
      </div>
    </div>
  );
}
