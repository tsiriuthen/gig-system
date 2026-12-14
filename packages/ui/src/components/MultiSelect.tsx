"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export interface MultiSelectOption {
  value: string;
  label: string;
  description?: string;
}

export interface MultiSelectProps {
  id: string;
  options: MultiSelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Accessible name for the search box, e.g. the field's label text. */
  label: string;
  /** Shown when the search matches nothing. */
  emptyText?: string;
  /** Start opened (for stories and screenshots). */
  defaultOpen?: boolean;
  /** Start with this search text (for stories and screenshots). */
  defaultQuery?: string;
}

/** Case-insensitive match on label or description; ignores spaces so "สาขา สยาม" finds "สาขาสยาม". */
function matches(option: MultiSelectOption, query: string) {
  const q = query.toLowerCase().replace(/\s+/g, "");
  if (!q) return true;
  const hay = `${option.label} ${option.description ?? ""}`.toLowerCase().replace(/\s+/g, "");
  return hay.includes(q);
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-warning px-0.5 text-warning-content">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/**
 * Searchable multi-select (combobox). Type to filter, arrow keys to move,
 * Enter to pick or unpick, Escape to close, Backspace on an empty box removes
 * the last pick. Picks show as removable chips under the box.
 */
export function MultiSelect({
  id,
  options,
  value,
  onChange,
  placeholder = "พิมพ์เพื่อค้นหา",
  invalid = false,
  describedBy,
  label,
  emptyText = "ไม่พบรายการที่ค้นหา",
  defaultOpen = false,
  defaultQuery = "",
}: MultiSelectProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState(defaultQuery);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const filtered = options.filter((o) => matches(o, query));
  const selected = options.filter((o) => value.includes(o.value));
  const activeIndex = Math.min(active, Math.max(filtered.length - 1, 0));

  // Close when clicking or focusing outside.
  useEffect(() => {
    const close = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("focusin", close);
    };
  }, []);

  // Keep the highlighted option in view when moving with the keyboard.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + filtered.length) % Math.max(filtered.length, 1));
    } else if (e.key === "Enter") {
      // Never submit the surrounding form from the search box.
      e.preventDefault();
      if (open && filtered[activeIndex]) toggle(filtered[activeIndex].value);
      else setOpen(true);
    } else if (e.key === "Escape") {
      if (open) e.preventDefault();
      setOpen(false);
    } else if (e.key === "Backspace" && query === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const optionId = (i: number) => `${id}-option-${i}`;

  return (
    <div ref={rootRef} className="flex flex-col gap-2">
      <div className="relative">
        <label className={`input h-13 w-full ${invalid ? "input-error" : ""}`}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="size-5 shrink-0 text-muted">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            id={id}
            type="text"
            role="combobox"
            autoComplete="off"
            aria-label={label}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && filtered.length ? optionId(activeIndex) : undefined}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            placeholder={selected.length ? `เลือกแล้ว ${selected.length} แห่ง · พิมพ์เพื่อเพิ่ม` : placeholder}
            className="grow"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onKeyDown={onKeyDown}
          />
          {query && (
            <button type="button" className="btn btn-ghost btn-circle btn-xs" aria-label="ล้างคำค้นหา" onClick={() => setQuery("")}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className="size-3.5">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </label>

        {open && (
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-multiselectable="true"
            aria-label={label}
            className="absolute inset-x-0 top-full z-20 mt-1 flex max-h-72 flex-col overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1.5 shadow-lg"
          >
            {filtered.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">{emptyText}</li>}
            {filtered.map((o, i) => {
              const isSelected = value.includes(o.value);
              return (
                <li
                  key={o.value}
                  id={optionId(i)}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-field px-3 py-2 ${i === activeIndex ? "bg-base-200" : ""}`}
                  onMouseEnter={() => setActive(i)}
                  // Keep focus in the search box so typing can continue.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => toggle(o.value)}
                >
                  <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-md border-2 ${isSelected ? "border-primary bg-primary text-primary-content" : "border-base-300"}`}>
                    {isSelected && (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                  </span>
                  <span className="flex flex-col">
                    <span className="font-medium">
                      <Highlight text={o.label} query={query} />
                    </span>
                    {o.description && (
                      <span className="text-sm text-muted">
                        <Highlight text={o.description} query={query} />
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="ที่เลือกไว้">
          {selected.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                className="btn btn-sm h-9 rounded-full border-0 bg-secondary font-medium text-secondary-content"
                onClick={() => toggle(o.value)}
                aria-label={`เอา ${o.label} ออก`}
              >
                {o.label}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className="size-3.5">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
