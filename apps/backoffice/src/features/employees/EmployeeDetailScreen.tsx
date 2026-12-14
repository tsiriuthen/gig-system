"use client";

import Link from "next/link";
import type { SiteRate } from "../settings/types";
import { useEffect, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { ChevronLeftIcon, RefreshIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import type { Position } from "../applicants/types";
import { useApiAction } from "../shell/useApiAction";
import { applyEmployeeAction, employeeMessage, type EmployeeAction } from "./actions";
import { EmployeeActionPanel, type EmployeeConfirm, type EmployeePanelMode } from "./EmployeeActionPanel";
import { LeaveSection, type NewLeave } from "./LeaveSection";
import { ContactInfo, EmployeeHistory, EmploymentInfo, ShiftSection, TermsTable } from "./EmployeeInfo";
import { StatusBadges } from "./StatusBadges";
import { fullName, type Employee } from "./types";

export interface EmployeeDetailScreenProps {
  role: Role;
  userName: string;
  sites: Site[];
  siteId: SiteSelection;
  today: string;
  /** Missing: the code is wrong, or a site manager opened someone from another site. */
  employee?: Employee;
  positions: Position[];
  rates: SiteRate[];
  managers: Record<string, string>;
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  listHref?: string;
  initialMode?: EmployeePanelMode;
  initialConfirm?: EmployeeConfirm;
  initialEditingShift?: boolean;
  initialAddingLeave?: boolean;
  initialLeaveDraft?: Partial<NewLeave>;
  initialCancelLeaveId?: string;
  showErrors?: boolean;
  /** An error from the last action, shown as a toast (stories). */
  initialError?: string;
  /** Like EmployeesScreen: a promise means the API does it and resolves with the employee. */
  onAction?: (code: string, action: EmployeeAction) => void | Promise<Employee>;
  onRetry?: () => void;
  /** Stories: called instead of following the back link. */
  onBack?: () => void;
  onSiteChange?: (siteId: SiteSelection) => void;
  onSignOut?: () => void;
}

/** One employee on its own page (layout A): details on the left, what to do next on the right. */
export function EmployeeDetailScreen({
  role, userName, sites, siteId, today, employee, positions, rates, managers, badges = {}, state = "ready", listHref = "/employees",
  initialMode, initialConfirm, initialEditingShift, initialAddingLeave, initialLeaveDraft, initialCancelLeaveId, showErrors, initialError, onAction, onRetry, onBack, onSiteChange, onSignOut,
}: EmployeeDetailScreenProps) {
  const [e, setE] = useState(employee);
  // The page loads the employee after the first render.
  const [given, setGiven] = useState(employee);
  if (given !== employee) {
    setGiven(employee);
    setE(employee);
  }
  const { busy, failure, track } = useApiAction(initialError);
  const [toast, setToast] = useState("");
  const [preset, setPreset] = useState(true);
  const manage = role === "hr" || role === "admin";
  // Site managers record leave for their own sites too (R10-Q5).
  const canLeave = !!e && e.hold?.kind !== "terminated" && (manage || sites.some((s) => s.id === e.siteId));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const run = async (action: EmployeeAction) => {
    if (!e) return;
    const message = employeeMessage(action, e, managers);
    const pending = onAction?.(e.code, action);
    if (pending) {
      const next = await track(pending);
      if (!next) return;
      setE(next);
    } else {
      setE(applyEmployeeAction(e, action, userName, today, { sites, positions, rates }));
    }
    setToast(message);
    setPreset(false);
  };

  const back = (
    <Link href={listHref} className="btn btn-ghost btn-sm gap-1 text-primary" onClick={onBack ? (ev) => { ev.preventDefault(); onBack(); } : undefined}>
      <ChevronLeftIcon className="size-4" />
      กลับไปรายชื่อพนักงาน
    </Link>
  );

  const card = "rounded-box border border-base-300 bg-base-100 px-6 py-5";

  return (
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      <AppShell
        role={role}
        userName={userName}
        sites={sites}
        siteId={siteId}
        current="employees"
        title={e ? fullName(e) : "พนักงาน"}
        headerAside={back}
        badges={badges}
        onSiteChange={onSiteChange}
        onSignOut={onSignOut}
      >
        {state === "loading" ? (
          <div className="grid grid-cols-[minmax(0,1fr)_26rem] gap-6" aria-busy="true">
            <div className="skeleton h-[30rem]" />
            <div className="skeleton h-80" />
          </div>
        ) : state === "error" ? (
          <div role="alert" className="flex flex-col items-center gap-4 rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
            <p className="font-semibold">โหลดข้อมูลพนักงานไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}>
              <RefreshIcon className="size-4" />
              ลองอีกครั้ง
            </button>
          </div>
        ) : !e ? (
          <div role="alert" className="rounded-box border border-base-300 bg-base-100 px-6 py-16 text-center">
            <p className="font-semibold">ไม่พบพนักงานนี้</p>
            <p className="mt-1 text-sm text-muted">รหัสพนักงานอาจไม่ถูกต้อง หรือไม่ได้อยู่ในสาขาของคุณ</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="-mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
              <StatusBadges employee={e} today={today} withType />
              <span className="tabular-nums">{e.code}</span>
              {e.nickname && <>· ชื่อเล่น {e.nickname}</>}
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_26rem] items-start gap-6">
              <div className="flex flex-col gap-6">
                <section className={`${card} space-y-5`}>
                  <h2 className="font-semibold">ข้อมูลพนักงาน</h2>
                  <EmploymentInfo employee={e} sites={sites} positions={positions} today={today} />
                  <ShiftSection
                    key={e.shift.start + e.shift.end + e.shift.days.join()}
                    employee={e}
                    canEdit={manage && e.hold?.kind !== "terminated"}
                    initialEditing={preset && initialEditingShift}
                    onSave={(shift) => run({ type: "editShift", shift })}
                  />
                  <ContactInfo employee={e} today={today} applicantHref={e.applicantId && `/applicants/${e.applicantId}`} />
                </section>
                <section className={card}>
                  <LeaveSection
                    key={e.leaves?.length ?? 0}
                    employee={e}
                    today={today}
                    canEdit={canLeave}
                    initialAdding={preset && initialAddingLeave}
                    initialDraft={preset ? initialLeaveDraft : undefined}
                    initialCancelId={preset ? initialCancelLeaveId : undefined}
                    showErrors={preset && !!initialAddingLeave && showErrors}
                    onAdd={(leave) => run({ type: "addLeave", leave })}
                    onCancel={(id) => run({ type: "cancelLeave", id })}
                  />
                </section>
                {e.type === "temp" && (
                  <section className={card}>
                    <h2 className="mb-3 font-semibold">ช่วงจ้างทั้งหมด</h2>
                    <TermsTable employee={e} sites={sites} positions={positions} />
                  </section>
                )}
                <section className={card}>
                  <h2 className="mb-4 font-semibold">ประวัติ</h2>
                  <EmployeeHistory employee={e} />
                </section>
              </div>

              <aside className={`sticky top-0 ${card}`}>
                <EmployeeActionPanel
                  key={e.history.length}
                  employee={e}
                  ctx={{ role, sites, positions, rates, managers, today }}
                  onAction={run}
                  initialMode={preset ? initialMode : undefined}
                  initialConfirm={preset ? initialConfirm : undefined}
                  showErrors={preset && showErrors}
                />
              </aside>
            </div>
          </div>
        )}
      </AppShell>

      {(toast || failure) && (
        <div className="toast toast-start absolute z-50">
          {failure ? (
            <div role="alert" className="alert alert-error text-sm shadow-lg">{failure}</div>
          ) : (
            <div role="status" className="alert alert-success text-sm shadow-lg">{toast}</div>
          )}
        </div>
      )}
    </div>
  );
}
