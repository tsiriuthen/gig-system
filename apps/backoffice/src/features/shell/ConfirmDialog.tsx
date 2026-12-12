"use client";

import { useEffect, useRef, useState } from "react";
import { AlertIcon } from "./icons";

/**
 * Asks before an action that is hard to undo, such as suspending or terminating an employee.
 * Lists what will happen, and asks for a reason when `reasonLabel` is given.
 */
export function ConfirmDialog({
  title, consequences, confirmLabel, tone = "danger", reasonLabel, reasonPlaceholder, showErrors = false, onConfirm, onCancel,
}: {
  title: string;
  /** What happens, one point each. */
  consequences: string[];
  confirmLabel: string;
  tone?: "danger" | "warning";
  /** Ask for a required reason under this label. */
  reasonLabel?: string;
  reasonPlaceholder?: string;
  /** Stories only. */
  showErrors?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(showErrors);
  const missing = !!reasonLabel && reason.trim() === "";

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const danger = tone === "danger";

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="confirm-title"
      // Esc: close only this dialog, not a drawer behind it.
      onKeyDown={(e) => { if (e.key === "Escape") e.stopPropagation(); }}
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
    >
      <div className="modal-box max-w-md">
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => { e.preventDefault(); setTried(true); if (!missing) onConfirm(reason.trim()); }}
        >
          <div className="flex items-start gap-3">
            <span className={`grid size-10 shrink-0 place-items-center rounded-full ${danger ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>
              <AlertIcon className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 id="confirm-title" className="text-lg font-semibold">{title}</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {consequences.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
          </div>

          {reasonLabel && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium">{reasonLabel} <span className="text-red-700" aria-hidden="true">*</span></span>
              <textarea
                className={`textarea w-full ${tried && missing ? "textarea-error" : ""}`}
                rows={3}
                maxLength={500}
                placeholder={reasonPlaceholder}
                value={reason}
                autoFocus
                aria-invalid={tried && missing}
                onChange={(e) => setReason(e.target.value)}
              />
              {tried && missing && <span className="mt-1 block text-sm text-red-700">ใส่เหตุผล</span>}
            </label>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" autoFocus={!reasonLabel} onClick={onCancel}>ยกเลิก</button>
            <button
              type="submit"
              className={`btn ${danger ? "border-red-600 bg-red-600 text-white hover:border-red-700 hover:bg-red-700" : "border-amber-400 bg-amber-400 text-amber-950 hover:border-amber-500 hover:bg-amber-500"}`}
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop bg-base-content/30" aria-hidden="true" onClick={onCancel} />
    </dialog>
  );
}
