"use client";

import type { SiteRate } from "../settings/types";
import { useEffect, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { ChevronLeftIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import { thaiDate } from "../dashboard/thaiDate";
import { ActionPanel, type PanelMode } from "./ActionPanel";
import { ApplicantHistory, ApplicantInfo } from "./ApplicantInfo";
import { actionMessage, applyAction, type ApplicantAction } from "./actions";
import { APPLICANT_STATUS, daysBetween, waitLabel, type Applicant, type Position } from "./types";

export interface ApplicantDetailScreenProps {
  role: Role;
  userName: string;
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  /** Missing: the id is wrong, or a site manager opened one not sent to their site. */
  applicant?: Applicant;
  positions: Position[];
  rates: SiteRate[];
  managers: Record<string, string>;
  badges?: Partial<Record<NavKey, number>>;
  listHref?: string;
  initialMode?: PanelMode;
  showErrors?: boolean;
  onAction?: (id: string, action: ApplicantAction) => void;
  /** Stories: called instead of following the back link. */
  onBack?: () => void;
  onSiteChange?: (siteId: SiteSelection) => void;
  onSignOut?: () => void;
}

/** The whole application on its own page, opened from "ดูข้อมูลเต็ม" in the drawer. */
export function ApplicantDetailScreen({
  role, userName, sites, siteId, today, applicant, positions, rates, managers, badges = {}, listHref = "/applicants",
  initialMode, showErrors, onAction, onBack, onSiteChange, onSignOut,
}: ApplicantDetailScreenProps) {
  const [ap, setAp] = useState(applicant);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const run = (action: ApplicantAction) => {
    if (!ap) return;
    setAp(applyAction(ap, action, userName, today, sites, positions));
    setToast(actionMessage(action, ap, managers));
    onAction?.(ap.id, action);
  };

  const back = (
    <a href={listHref} className="btn btn-ghost btn-sm gap-1 text-primary" onClick={onBack ? (e) => { e.preventDefault(); onBack(); } : undefined}>
      <ChevronLeftIcon className="size-4" />
      กลับไปรายการใบสมัคร
    </a>
  );

  const waiting = ap && (ap.status === "reviewing" || ap.status === "awaiting_approval");

  return (
    <div className="relative h-full">
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="applicants"
        title={ap ? `${ap.firstName} ${ap.lastName}` : "ใบสมัคร"}
        headerAside={back}
        badges={badges}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {!ap ? (
          <div role="alert" className="rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
            <p className="font-semibold">ไม่พบใบสมัครนี้</p>
            <p className="mt-1 text-sm text-muted">ใบสมัครอาจถูกลบ หรือไม่ได้ส่งมาที่สาขาของคุณ</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <p className="-mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span className={`badge ${APPLICANT_STATUS[ap.status].tone} border-0 font-semibold`}>{APPLICANT_STATUS[ap.status].label}</span>
              <span className="tabular-nums">{ap.no}</span>
              {ap.nickname && <>· ชื่อเล่น {ap.nickname}</>}
              <>· สมัครเมื่อ {thaiDate(ap.appliedAt)}</>
              {waiting && <>· รอ {waitLabel(daysBetween(ap.since, today))}</>}
            </p>

            <div className="grid grid-cols-[minmax(0,1fr)_26rem] items-start gap-6">
              <div className="flex flex-col gap-6">
                <section className="rounded-box border border-base-300 bg-base-100 px-6 py-5">
                  <h2 className="mb-4 font-semibold">ข้อมูลผู้สมัคร</h2>
                  <ApplicantInfo applicant={ap} sites={sites} today={today} />
                </section>
                <section className="rounded-box border border-base-300 bg-base-100 px-6 py-5">
                  <h2 className="mb-4 font-semibold">ประวัติ</h2>
                  <ApplicantHistory applicant={ap} />
                </section>
              </div>

              <aside className="sticky top-0 rounded-box border border-base-300 bg-base-100 px-6 py-5">
                <ActionPanel
                  key={ap.status}
                  applicant={ap}
                  ctx={{ role, sites, positions, rates, managers, today }}
                  initialMode={initialMode}
                  showErrors={showErrors}
                  handlers={{
                    onSend: (e) => run({ type: "send", employment: e }),
                    onWithdraw: () => run({ type: "withdraw" }),
                    onApprove: () => run({ type: "approve", employeeCode: "EMP-0150" }),
                    onReturn: (r) => run({ type: "return", reason: r }),
                    onReject: (r) => run({ type: "reject", reason: r }),
                  }}
                />
              </aside>
            </div>
          </div>
        )}
      </AppShell>

      {toast && (
        <div className="toast toast-start absolute z-50">
          <div role="status" className="alert alert-success text-sm shadow-lg">{toast}</div>
        </div>
      )}
    </div>
  );
}
