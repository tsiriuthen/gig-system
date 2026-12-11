"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, LogoutIcon, UserCogIcon } from "./icons";

/** Initials for the avatar when there is no photo: first letter of the first and last name. */
const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? "").join("");

/** Top-right user button: round avatar, name and position. Opens a menu with profile settings and sign out. */
export function UserMenu({
  name, position, avatarUrl, onSignOut, initialOpen = false,
}: {
  name: string;
  position: string;
  avatarUrl?: string;
  onSignOut?: () => void;
  /** Stories only. */
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        className="flex items-center gap-3 rounded-field px-2 py-1.5 text-left hover:bg-base-200"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`บัญชีของ ${name}`}
        onClick={() => setOpen((o) => !o)}
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="size-9 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {initials(name)}
          </span>
        )}
        <span className="leading-tight">
          <span className="block text-sm font-semibold">{name}</span>
          <span className="block text-xs text-muted">{position}</span>
        </span>
        <ChevronDownIcon className={`size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul role="menu" aria-label="เมนูบัญชี" className="menu absolute right-0 z-40 mt-2 w-60 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg">
          <li role="none" className="menu-disabled">
            <button type="button" role="menuitem" aria-disabled="true" className="flex cursor-not-allowed items-center gap-2 text-base-content/45" tabIndex={-1}>
              <UserCogIcon className="size-4" />
              ตั้งค่าโปรไฟล์
              <span className="badge badge-ghost badge-sm ml-auto">เร็วๆ นี้</span>
            </button>
          </li>
          <li role="separator" aria-hidden="true" className="pointer-events-none my-1 h-px bg-base-300 p-0" />
          <li role="none">
            <button type="button" role="menuitem" autoFocus={!initialOpen} className="flex items-center gap-2 text-red-600 hover:bg-red-50" onClick={() => { setOpen(false); onSignOut?.(); }}>
              <LogoutIcon className="size-4" />
              ออกจากระบบ
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
