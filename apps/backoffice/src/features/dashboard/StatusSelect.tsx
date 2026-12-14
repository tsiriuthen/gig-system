"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { PresenceStatus } from "./DashboardScreen";
import { PAST_STATUSES, STATUS, TODAY_STATUSES, statusLabel } from "./status";

type Value = PresenceStatus | "all";

function Option({ value, past }: { value: Value; past: boolean }) {
  if (value === "all") return <span className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full border border-base-content/30" />ทุกสถานะ</span>;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${STATUS[value].dot}`} />
      {statusLabel(value, past)}
    </span>
  );
}

/** A select whose options carry each status colour, which a native <select> can't show. */
export function StatusSelect({ value, onChange, past = false }: { value: Value; onChange: (v: Value) => void; past?: boolean }) {
  const OPTIONS: Value[] = ["all", ...(past ? PAST_STATUSES : TODAY_STATUSES)];
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(OPTIONS.indexOf(value));
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const pick = (v: Value) => { onChange(v); setOpen(false); button.current?.focus(); };
  const show = () => { setActive(OPTIONS.indexOf(value)); setOpen(true); };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { show(); return; }
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : OPTIONS.length - 1)) % OPTIONS.length);
    }
    if ((e.key === "Enter" || e.key === " ") && open) { e.preventDefault(); pick(OPTIONS[active]); }
  };

  return (
    <div ref={root} className="relative" onKeyDown={onKey}>
      <button
        ref={button}
        type="button"
        aria-label="สถานะ"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="status-listbox"
        className="select select-sm w-56 text-left"
        onClick={() => (open ? setOpen(false) : show())}
      >
        <Option value={value} past={past} />
      </button>
      {open && (
        <ul
          id="status-listbox"
          role="listbox"
          aria-label="สถานะ"
          aria-activedescendant={`status-opt-${OPTIONS[active]}`}
          className="absolute right-0 z-20 mt-1 w-56 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg"
        >
          {OPTIONS.map((o, i) => (
            <li
              key={o}
              id={`status-opt-${o}`}
              role="option"
              aria-selected={o === value}
              className={`cursor-pointer rounded-field px-3 py-2 text-sm ${i === active ? "bg-base-200" : ""} ${o === value ? "font-semibold" : ""}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
            >
              <Option value={o} past={past} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
