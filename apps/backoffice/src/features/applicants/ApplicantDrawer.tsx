"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Site } from "../shell/AppShell";
import { ExpandIcon, XIcon } from "../shell/icons";
import { thaiDate } from "../dashboard/thaiDate";
import { ActionPanel, type ActionContext, type ActionHandlers, type PanelMode } from "./ActionPanel";
import { ApplicantInfo } from "./ApplicantInfo";
import { APPLICANT_STATUS, daysBetween, waitLabel, type Applicant } from "./types";

/** Slides in from the right over the list. "ดูข้อมูลเต็ม" opens the full page. */
export function ApplicantDrawer({
  applicant: ap, sites, ctx, handlers, busy = false, fullHref, onOpenFull, onClose, initialMode, showErrors,
}: {
  applicant: Applicant;
  sites: Site[];
  ctx: ActionContext;
  handlers: ActionHandlers;
  /** An action is being sent: its buttons wait. */
  busy?: boolean;
  fullHref: string;
  /** Stories: called instead of following the link. */
  onOpenFull?: (id: string) => void;
  onClose: () => void;
  initialMode?: PanelMode;
  showErrors?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ap.id, onClose]);

  const waiting = ap.status === "reviewing" || ap.status === "awaiting_approval";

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
            <p className="text-xs text-muted tabular-nums">{ap.no}</p>
            <h2 id="drawer-title" className="text-lg font-semibold">
              {ap.firstName} {ap.lastName}
              {ap.nickname && <span className="font-normal text-muted"> ({ap.nickname})</span>}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span className={`badge ${APPLICANT_STATUS[ap.status].tone} border-0 font-semibold`}>{APPLICANT_STATUS[ap.status].label}</span>
              สมัครเมื่อ {thaiDate(ap.appliedAt)}
              {waiting && <> · รอ {waitLabel(daysBetween(ap.since, ctx.today))}</>}
            </p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <Link
              href={fullHref}
              className="btn btn-ghost btn-sm gap-1.5 text-primary"
              onClick={onOpenFull ? (e) => { e.preventDefault(); onOpenFull(ap.id); } : undefined}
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
          <div className="px-6 py-5">
            <ApplicantInfo applicant={ap} sites={sites} today={ctx.today} compact />
          </div>
          <fieldset disabled={busy} aria-busy={busy} className="border-t border-base-300 bg-base-200/50 px-6 py-5">
            <ActionPanel key={`${ap.id}-${ap.status}`} applicant={ap} ctx={ctx} handlers={handlers} initialMode={initialMode} showErrors={showErrors} />
          </fieldset>
        </div>
      </div>
    </div>
  );
}
