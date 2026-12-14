"use client";

import { useEffect } from "react";
import { XIcon } from "../shell/icons";

/** A form dialog over the screen, closed with Esc or a click outside. */
export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-6" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="settings-dialog-title" className={`w-full ${wide ? "max-w-lg" : "max-w-md"} space-y-4 rounded-box bg-base-100 p-6 shadow-xl`}>
        <div className="flex items-start gap-3">
          <h2 id="settings-dialog-title" className="flex-1 text-lg font-semibold">{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label="ปิด" onClick={onClose}><XIcon className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, required = false, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}{required && <span className="text-red-700" aria-hidden="true"> *</span>}</span>
      {children}
      {error ? <span className="mt-1 block text-red-700">{error}</span> : hint && <span className="mt-1 block text-muted">{hint}</span>}
    </label>
  );
}

export const card = "rounded-box border border-base-300 bg-base-100";
