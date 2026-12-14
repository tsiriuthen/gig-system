"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ExpandIcon, XIcon } from "../shell/icons";
import type { ActionContext } from "../applicants/ActionPanel";
import type { EmployeeAction } from "./actions";
import { EmployeeActionPanel, type EmployeeConfirm, type EmployeePanelMode } from "./EmployeeActionPanel";
import { ContactInfo, EmploymentInfo, ShiftSection } from "./EmployeeInfo";
import { StatusBadges } from "./StatusBadges";
import type { Employee } from "./types";

/** Slides in from the right over the list. "ดูข้อมูลเต็ม" opens the employee's page. */
export function EmployeeDrawer({
  employee: e, ctx, fullHref, onAction, onOpenFull, onClose, initialMode, initialConfirm, showErrors,
}: {
  employee: Employee;
  ctx: ActionContext;
  fullHref: string;
  onAction: (a: EmployeeAction) => void;
  /** Stories: called instead of following the link. */
  onOpenFull?: (code: string) => void;
  onClose: () => void;
  initialMode?: EmployeePanelMode;
  initialConfirm?: EmployeeConfirm;
  showErrors?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const manage = ctx.role === "hr" || ctx.role === "admin";

  useEffect(() => {
    panel.current?.focus();
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [e.code, onClose]);

  return (
    <div className="absolute inset-0 z-40">
      <div className="absolute inset-0 bg-base-content/20" aria-hidden="true" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex w-[560px] flex-col bg-base-100 shadow-2xl outline-none"
      >
        <header className="flex items-start gap-3 border-b border-base-300 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs text-muted tabular-nums">{e.code}</p>
            <h2 id="drawer-title" className="text-lg font-semibold">
              {e.firstName} {e.lastName}
              {e.nickname && <span className="font-normal text-muted"> ({e.nickname})</span>}
            </h2>
            <div className="mt-1"><StatusBadges employee={e} today={ctx.today} withType /></div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <Link
              href={fullHref}
              className="btn btn-ghost btn-sm gap-1.5 text-primary"
              onClick={onOpenFull ? (ev) => { ev.preventDefault(); onOpenFull(e.code); } : undefined}
            >
              <ExpandIcon className="size-4" />
              ดูข้อมูลเต็ม
            </Link>
            <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label="ปิด" onClick={onClose}>
              <XIcon className="size-5" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="space-y-5 px-6 py-5">
            <EmploymentInfo employee={e} sites={ctx.sites} positions={ctx.positions} today={ctx.today} />
            <ShiftSection key={e.code} employee={e} canEdit={manage} onSave={(shift) => onAction({ type: "editShift", shift })} />
            <ContactInfo employee={e} today={ctx.today} compact />
          </div>
          <div className="border-t border-base-300 bg-base-200/50 px-6 py-5">
            <EmployeeActionPanel
              key={`${e.code}-${e.history.length}`}
              employee={e}
              ctx={ctx}
              onAction={onAction}
              initialMode={initialMode}
              initialConfirm={initialConfirm}
              showErrors={showErrors}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
