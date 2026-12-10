"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
}

export interface ComboboxProps {
  id: string;
  options: ComboboxOption[];
  /** Selected option value, or "" for none. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  /** Shown when the search matches nothing. */
  emptyText?: string;
  /** Start opened with this search text (for stories and screenshots). */
  defaultQuery?: string;
  defaultOpen?: boolean;
}

/** Ignores case and spaces, matches anywhere in the label or description. */
function normalize(text: string) {
  return text.toLowerCase().replace(/\s+/g, "");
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
 * Single-select autocomplete. Shows the chosen label; focusing it opens the full
 * list, typing filters it (labels that start with the text come first), arrow
 * keys move, Enter picks, Escape or leaving the box keeps the previous choice.
 */
export function Combobox({
  id,
  options,
  value,
  onChange,
  placeholder = "พิมพ์เพื่อค้นหา",
  disabled = false,
  invalid = false,
  describedBy,
  emptyText = "ไม่พบรายการที่ค้นหา",
  defaultQuery,
  defaultOpen = false,
}: ComboboxProps) {
  // null = not editing: the box shows the selected label.
  const [query, setQuery] = useState<string | null>(defaultQuery ?? (defaultOpen ? "" : null));
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const open = query !== null && !disabled;
  const selected = options.find((o) => o.value === value);

  const q = normalize(query ?? "");
  const filtered = !q
    ? options
    : options
        .filter((o) => normalize(`${o.label} ${o.description ?? ""}`).includes(q))
        .sort((a, b) => Number(!normalize(a.label).startsWith(q)) - Number(!normalize(b.label).startsWith(q)));
  const activeIndex = Math.min(active, Math.max(filtered.length - 1, 0));

  const close = () => setQuery(null);

  useEffect(() => {
    const onOutside = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setQuery(null);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, []);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const openList = () => {
    if (disabled || open) return;
    setQuery("");
    // Start on the current choice so the list opens where the user left off.
    setActive(Math.max(options.findIndex((o) => o.value === value), 0));
  };

  const pick = (option: ComboboxOption) => {
    onChange(option.value);
    close();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + filtered.length) % Math.max(filtered.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && filtered[activeIndex]) pick(filtered[activeIndex]);
      else openList();
    } else if (e.key === "Escape") {
      if (open) e.preventDefault();
      close();
    } else if (e.key === "Tab" && open && q && filtered.length === 1) {
      // Typed enough to leave one match: Tab takes it and moves on.
      pick(filtered[0]);
    }
  };

  const optionId = (i: number) => `${id}-option-${i}`;

  return (
    <div ref={rootRef} className="relative">
      <label className={`input h-13 w-full ${invalid ? "input-error" : ""} ${disabled ? "cursor-not-allowed bg-base-200" : ""}`}>
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered.length ? optionId(activeIndex) : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          placeholder={open && selected ? selected.label : placeholder}
          className="grow disabled:cursor-not-allowed"
          value={query ?? selected?.label ?? ""}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onFocus={openList}
          onClick={openList}
          onKeyDown={onKeyDown}
        />
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`size-5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </label>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 flex max-h-72 flex-col overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1.5 shadow-lg"
        >
          {filtered.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">{emptyText}</li>}
          {filtered.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={optionId(i)}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-field px-3 py-2 ${i === activeIndex ? "bg-base-200" : ""}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
              >
                <span className="flex flex-col">
                  <span className={isSelected ? "font-semibold text-primary" : "font-medium"}>
                    <Highlight text={o.label} query={query ?? ""} />
                  </span>
                  {o.description && <span className="text-sm text-muted">{o.description}</span>}
                </span>
                {isSelected && (
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 text-primary">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
