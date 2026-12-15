"use client";

import { useEffect, useState } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { RefreshIcon } from "../shell/icons";
import { roleLabel, type NavKey, type Role } from "../shell/nav";
import type { Employee } from "../employees/types";
import type { SiteInfo } from "../sites/types";
import { LeaveSection } from "./LeaveSection";
import { PositionsSection, type PositionAction } from "./PositionsSection";
import { RatesSection, type RateAction, type RateFilter } from "./RatesSection";
import { UsersSection, type UserAction } from "./UsersSection";
import { card } from "./Dialog";
import { useApiAction } from "../shell/useApiAction";
import { rateOn, userStatus, type BackofficeUser, type MasterPosition, type Quotas, type SiteRate, type UserCandidate } from "./types";

export type Section = "users" | "positions" | "rates" | "leave";
const SECTIONS: { key: Section; label: string }[] = [
  { key: "users", label: "ผู้ใช้" },
  { key: "positions", label: "ตำแหน่งงาน" },
  { key: "rates", label: "ค่าแรง" },
  { key: "leave", label: "วันลา" },
];

export type SettingsAction =
  | { section: "users"; action: UserAction }
  | { section: "positions"; action: PositionAction }
  | { section: "rates"; action: RateAction }
  | { section: "leave"; quotas: Quotas };

/** Everything on the page, as the API answers after each change. */
export interface SettingsData {
  users: BackofficeUser[];
  candidates: UserCandidate[];
  positions: MasterPosition[];
  rates: SiteRate[];
  quotas: Quotas;
  quotasUpdated?: { at: string; by: string };
}

export interface SettingsScreenProps {
  role: Role;
  userName: string;
  /** The signed-in admin's employee code. */
  me: string;
  sites: Site[];
  siteId: SiteSelection;
  siteInfos: SiteInfo[];
  today: string;
  users: BackofficeUser[];
  candidates: UserCandidate[];
  positions: MasterPosition[];
  rates: SiteRate[];
  quotas: Quotas;
  quotasUpdated?: { at: string; by: string };
  employees: Employee[];
  badges?: Partial<Record<NavKey, number>>;
  state?: "ready" | "loading" | "error";
  initialSection?: Section;
  /** Stories only: open a dialog or fill a form. */
  initial?: {
    query?: string;
    addUser?: boolean;
    userConfirm?: { kind: "role" | "disable" | "enable"; code: string };
    positionName?: string;
    positionEdit?: { id: string; name: string };
    positionConfirm?: string;
    rateFilter?: RateFilter;
    rateEdit?: string;
    rateCancel?: string;
    rateDraft?: { rate: string; from: string };
    leaveDraft?: Record<"sick" | "personal" | "vacation", string>;
  };
  showErrors?: boolean;
  /** Stories: the failure message an action showed. */
  initialError?: string;
  /** A promise means the API does it and resolves with the page's data; otherwise it applies here (stories). */
  onAction?: (a: SettingsAction) => void | Promise<SettingsData>;
  onSiteChange?: (siteId: SiteSelection) => void;
  onRetry?: () => void;
  onSignOut?: () => void;
}

/** Users and Master data (layout B): a sub-menu on the left, one section at a time (settings.md). Admins only. */
export function SettingsScreen({
  role, userName, me, sites, siteId, siteInfos, today, users: initialUsers, candidates: initialCandidates, positions: initialPositions,
  rates: initialRates, quotas: initialQuotas, quotasUpdated, employees, badges = {}, state = "ready", initialSection = "users", initial = {},
  showErrors = false, initialError, onAction, onSiteChange, onRetry, onSignOut,
}: SettingsScreenProps) {
  const [section, setSection] = useState<Section>(initialSection);
  const [users, setUsers] = useState(initialUsers);
  const [candidates, setCandidates] = useState(initialCandidates);
  const [positions, setPositions] = useState(initialPositions);
  const [rates, setRates] = useState(initialRates);
  const [quotas, setQuotas] = useState(initialQuotas);
  const [updated, setUpdated] = useState(quotasUpdated);
  const [toast, setToast] = useState("");
  const { busy, failure, track } = useApiAction(initialError);

  const replace = (d: SettingsData) => {
    setUsers(d.users);
    setCandidates(d.candidates);
    setPositions(d.positions);
    setRates(d.rates);
    setQuotas(d.quotas);
    setUpdated(d.quotasUpdated);
  };
  // Data loaded by the page after the first render replaces what is shown.
  const fromProps: SettingsData = {
    users: initialUsers, candidates: initialCandidates, positions: initialPositions, rates: initialRates,
    quotas: initialQuotas, quotasUpdated,
  };
  const [given, setGiven] = useState(fromProps);
  if ((Object.keys(fromProps) as (keyof SettingsData)[]).some((k) => fromProps[k] !== given[k])) {
    setGiven(fromProps);
    replace(fromProps);
  }

  /** The API's answer replaces the page; without an API (stories) `local` applies the change. */
  const apply = async (a: SettingsAction, msg: string, local: () => void) => {
    const pending = onAction?.(a);
    if (pending) {
      const d = await track(pending);
      if (!d) return;
      replace(d);
    } else {
      local();
    }
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const log = (text: string) => ({ at: today, by: userName, text });

  const openSites = siteInfos.filter((s) => !s.closed && (siteId === "all" || s.id === siteId));
  const active = positions.filter((p) => !p.inactive);
  const inUse = employees.reduce<Record<string, number>>((m, e) => {
    const working = e.type === "permanent" ? !e.hold : e.terms.some((t) => t.start <= today && today <= t.end);
    if (working) m[e.positionId] = (m[e.positionId] ?? 0) + 1;
    return m;
  }, {});
  const unsetRates = openSites.reduce((n, s) => n + active.filter((p) => !rateOn(rates.find((r) => r.siteId === s.id && r.positionId === p.id), today).current).length, 0);
  const invited = users.filter((u) => userStatus(u) === "invited").length;
  const hint: Partial<Record<Section, { n: number; tone: string; label: string }>> = {
    users: invited ? { n: invited, tone: "bg-amber-100 text-amber-900", label: "รอตั้งรหัสผ่าน" } : undefined,
    rates: unsetRates ? { n: unsetRates, tone: "bg-amber-100 text-amber-900", label: "ยังไม่ตั้ง" } : undefined,
  };

  const onUser = (a: UserAction, msg: string) => apply({ section: "users", action: a }, msg, () => {
    if (a.type === "add") {
      const c = candidates.find((x) => x.code === a.code)!;
      setUsers((us) => [...us, { ...c, role: a.role, passwordSet: false, inviteSentAt: today, history: [log(`เพิ่มบัญชี role ${roleLabel[a.role]} ส่งอีเมลตั้งรหัสผ่าน`)] }]);
      setCandidates((cs) => cs.filter((x) => x.code !== a.code));
    } else {
      setUsers((us) => us.map((u) => {
        if (u.code !== a.code) return u;
        if (a.type === "role") return { ...u, role: a.role, history: [...u.history, log(`เปลี่ยน role เป็น ${roleLabel[a.role]}`)] };
        if (a.type === "resend") return { ...u, inviteSentAt: today, history: [...u.history, log("ส่งอีเมลตั้งรหัสผ่านอีกครั้ง")] };
        if (a.type === "disable") return { ...u, disabled: { at: today, by: userName }, history: [...u.history, log("ปิดบัญชี")] };
        return { ...u, disabled: undefined, history: [...u.history, log("เปิดบัญชี")] };
      }));
    }
  });

  const onPosition = (a: PositionAction, msg: string) => apply({ section: "positions", action: a }, msg, () => {
    if (a.type === "add") {
      setPositions((ps) => [...ps, { id: `pos-${ps.length + 1}`, name: a.name, history: [log("เพิ่มตำแหน่ง")] }]);
    } else {
      setPositions((ps) => ps.map((p) => {
        if (p.id !== a.id) return p;
        if (a.type === "rename") return { ...p, name: a.name, history: [...p.history, log(`เปลี่ยนชื่อจาก ${p.name}`)] };
        if (a.type === "deactivate") return { ...p, inactive: true, history: [...p.history, log("ปิดใช้งาน")] };
        return { ...p, inactive: false, history: [...p.history, log("เปิดใช้งาน")] };
      }));
    }
  });

  const onRate = (a: RateAction, msg: string) => apply({ section: "rates", action: a }, msg, () => {
    setRates((rs) => {
      const found = rs.find((r) => r.siteId === a.siteId && r.positionId === a.positionId);
      const old = found?.changes ?? [];
      // A new rate replaces any set for the same day or later; cancelling removes that one only.
      const changes = a.type === "set"
        ? [...old.filter((c) => c.from < a.from), { rate: a.rate, from: a.from, by: userName, at: today }]
        : old.filter((c) => c.from !== a.from);
      return found
        ? rs.map((r) => (r === found ? { ...r, changes } : r))
        : [...rs, { siteId: a.siteId, positionId: a.positionId, changes }];
    });
  });

  return (
    <div className={`relative h-full ${busy ? "pointer-events-none cursor-wait" : ""}`} aria-busy={busy}>
      <AppShell role={role} userName={userName} sites={sites} siteId={siteId} current="settings" title="ผู้ใช้และข้อมูล Master"
        badges={badges} onSiteChange={onSiteChange} onSignOut={onSignOut}>
        {state === "error" ? (
          <div role="alert" className={`flex flex-col items-center gap-4 ${card} px-6 py-16 text-center`}>
            <p className="font-semibold">โหลดข้อมูล Master ไม่ได้</p>
            <p className="text-sm text-muted">ตรวจสอบอินเทอร์เน็ต แล้วลองอีกครั้ง</p>
            <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={onRetry}><RefreshIcon className="size-4" />ลองอีกครั้ง</button>
          </div>
        ) : (
          <div className={`${card} grid min-h-full grid-cols-[13rem_minmax(0,1fr)]`}>
            <nav aria-label="ข้อมูล Master" className="border-r border-base-300 p-3">
              <ul className="space-y-1">
                {SECTIONS.map((s) => {
                  const on = s.key === section;
                  const h = state === "ready" ? hint[s.key] : undefined;
                  return (
                    <li key={s.key}>
                      <button type="button" aria-current={on ? "page" : undefined}
                        className={`flex w-full items-center gap-2 rounded-field px-3 py-2 text-left text-sm ${on ? "bg-primary/10 font-semibold text-primary" : "text-base-content hover:bg-base-200"}`}
                        onClick={() => setSection(s.key)}>
                        <span className="flex-1">{s.label}</span>
                        {h && <span className={`badge badge-sm border-0 tabular-nums ${h.tone}`} title={h.label}>{h.n}<span className="sr-only"> {h.label}</span></span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {state === "loading" ? (
              <div className="space-y-2 p-5" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-8" />)}</div>
            ) : (
              <div className="min-w-0 p-5">
              {section === "users" ? (
              <UsersSection me={me} today={today} users={users} candidates={candidates} sites={siteInfos}
                initialAdd={initial.addUser} initialConfirm={initial.userConfirm} initialQuery={initial.query} showErrors={showErrors} onAction={onUser} />
            ) : section === "positions" ? (
              <PositionsSection positions={positions} inUse={inUse}
                initialName={initial.positionName} initialEdit={initial.positionEdit} initialConfirm={initial.positionConfirm} showErrors={showErrors} onAction={onPosition} />
            ) : section === "rates" ? (
              <RatesSection key={String(siteId)} today={today} sites={openSites} positions={active} rates={rates}
                initialFilter={initial.rateFilter} initialQuery={initial.query} initialEdit={initial.rateEdit} initialCancel={initial.rateCancel}
                initialDraft={initial.rateDraft} showErrors={showErrors} onAction={onRate} />
            ) : (
              <LeaveSection today={today} quotas={quotas} updated={updated} initialDraft={initial.leaveDraft} showErrors={showErrors}
                onSave={(q, msg) => apply({ section: "leave", quotas: q }, msg, () => { setQuotas(q); setUpdated({ at: today, by: userName }); })} />
              )}
              </div>
            )}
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
