"use client";

import Link from "next/link";
import { useApiAction } from "../shell/useApiAction";
import { useState, type ReactNode } from "react";
import { AppShell, type Site, type SiteSelection } from "../shell/AppShell";
import { ChevronLeftIcon } from "../shell/icons";
import type { NavKey, Role } from "../shell/nav";
import type { Position } from "../applicants/types";
import { ShiftFields } from "./ShiftFields";
import { shiftErrors, type Employee, type Shift } from "./types";

export interface NewEmployeeForm {
  firstName: string;
  lastName: string;
  nickname: string;
  phone: string;
  email: string;
  siteId: string;
  positionId: string;
  shift: Shift;
}

const EMPTY: NewEmployeeForm = {
  firstName: "", lastName: "", nickname: "", phone: "", email: "", siteId: "", positionId: "",
  shift: { days: [0, 1, 2, 3, 4], start: "09:00", end: "17:00" },
};

export interface NewEmployeeScreenProps {
  role: Role;
  userName: string;
  sites: Site[];
  siteId: SiteSelection;
  positions: Position[];
  /** For the duplicate phone check. */
  employees: Employee[];
  badges?: Partial<Record<NavKey, number>>;
  initial?: Partial<NewEmployeeForm>;
  showErrors?: boolean;
  /** Stories: show the saved state for this code. */
  savedCode?: string;
  /** An error from saving, shown above the form (stories). */
  initialError?: string;
  /**
   * Saves and returns the new employee code; the API sends the set-PIN email (R5-Q3). A promise
   * means the API saves it: the form waits, and shows the rejected promise's message.
   */
  onCreate?: (form: NewEmployeeForm) => string | Promise<string>;
  onBack?: () => void;
  onSiteChange?: (siteId: SiteSelection) => void;
  onSignOut?: () => void;
}

/** HR adds a permanent employee: only what the time clock needs, no wage or term (R1-Q5, R5-Q3). */
export function NewEmployeeScreen({
  role, userName, sites, siteId, positions, employees, badges = {}, initial, showErrors = false, savedCode,
  initialError, onCreate, onBack, onSiteChange, onSignOut,
}: NewEmployeeScreenProps) {
  const { busy, failure, track } = useApiAction(initialError);
  const [f, setF] = useState<NewEmployeeForm>({ ...EMPTY, ...initial });
  const [tried, setTried] = useState(showErrors);
  const [saved, setSaved] = useState(savedCode);
  const set = <K extends keyof NewEmployeeForm>(k: K, v: NewEmployeeForm[K]) => setF((x) => ({ ...x, [k]: v }));

  const phone = f.phone.replace(/\D/g, "");
  const shift = shiftErrors(f.shift);
  const errors = {
    firstName: f.firstName.trim() ? "" : "ใส่ชื่อ",
    lastName: f.lastName.trim() ? "" : "ใส่นามสกุล",
    phone: !phone ? "ใส่เบอร์โทร" : phone.length !== 10 ? "เบอร์โทรต้องมี 10 หลัก"
      : employees.some((e) => e.phone === phone) ? "เบอร์นี้เป็นของพนักงานคนอื่นแล้ว" : "",
    email: !f.email.trim() ? "ใส่อีเมล" : /^\S+@\S+\.\S+$/.test(f.email.trim()) ? "" : "อีเมลไม่ถูกต้อง",
    siteId: f.siteId ? "" : "เลือกสาขา",
    positionId: f.positionId ? "" : "เลือกตำแหน่ง",
  };
  const ok = Object.values(errors).every((x) => !x) && !shift.days && !shift.time;
  const err = (k: keyof typeof errors) => (tried ? errors[k] : "");

  const field = (label: string, key: keyof typeof errors | null, control: ReactNode, optional = false) => (
    <div>
      <span className="mb-1 block text-sm font-medium">
        {label} {optional ? <span className="font-normal text-muted">(ไม่บังคับ)</span> : <span className="text-red-700" aria-hidden="true">*</span>}
      </span>
      {control}
      {key && err(key) && <span className="mt-1 block text-sm text-red-700">{err(key)}</span>}
    </div>
  );

  const back = (
    <Link href="/employees" className="btn btn-ghost btn-sm gap-1 text-primary" onClick={onBack ? (ev) => { ev.preventDefault(); onBack(); } : undefined}>
      <ChevronLeftIcon className="size-4" />
      กลับไปรายชื่อพนักงาน
    </Link>
  );

  return (
    <AppShell
      role={role}
      userName={userName}
      sites={sites}
      siteId={siteId}
      current="employees"
      title="เพิ่มพนักงานประจำ"
      headerAside={back}
      badges={badges}
      onSiteChange={onSiteChange}
      onSignOut={onSignOut}
    >
      {saved ? (
        <div role="status" className="mx-auto max-w-xl rounded-box border border-green-200 bg-green-50 px-6 py-8 text-center text-green-950">
          <p className="text-lg font-semibold">เพิ่ม {f.firstName} {f.lastName} แล้ว</p>
          <p className="mt-1">รหัสพนักงาน <span className="font-semibold tabular-nums">{saved}</span></p>
          <p className="mt-1 text-sm">ส่งลิงก์ตั้ง PIN ไปที่ {f.email} แล้ว ลงเวลาได้หลังตั้ง PIN</p>
          <div className="mt-5 flex justify-center gap-2">
            <Link href={`/employees/${saved}`} className="btn btn-primary btn-sm">ดูข้อมูลพนักงาน</Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setF(EMPTY); setTried(false); setSaved(undefined); }}>เพิ่มอีกคน</button>
          </div>
        </div>
      ) : (
        <form
          noValidate
          className="mx-auto max-w-2xl space-y-6 rounded-box border border-base-300 bg-base-100 px-8 py-6"
          onSubmit={async (ev) => {
            ev.preventDefault();
            setTried(true);
            if (!ok) return;
            const result = onCreate?.({ ...f, phone, email: f.email.trim() }) ?? "EMP-0160";
            const code = typeof result === "string" ? result : await track(result);
            if (code) setSaved(code);
          }}
        >
          {failure && <div role="alert" className="alert alert-error text-sm">{failure}</div>}
          <p className="text-sm text-muted">พนักงานประจำไม่มีค่าแรงรายชั่วโมงและช่วงจ้างในระบบนี้ บันทึกแล้วระบบส่งลิงก์ตั้ง PIN ทางอีเมลทันที</p>

          <fieldset className="space-y-3">
            <legend className="mb-2 font-semibold">ข้อมูลพนักงาน</legend>
            <div className="grid grid-cols-2 gap-3">
              {field("ชื่อ", "firstName", <input aria-label="ชื่อ" className={`input w-full ${err("firstName") ? "input-error" : ""}`} value={f.firstName} onChange={(ev) => set("firstName", ev.target.value)} />)}
              {field("นามสกุล", "lastName", <input aria-label="นามสกุล" className={`input w-full ${err("lastName") ? "input-error" : ""}`} value={f.lastName} onChange={(ev) => set("lastName", ev.target.value)} />)}
              {field("ชื่อเล่น", null, <input aria-label="ชื่อเล่น" className="input w-full" value={f.nickname} onChange={(ev) => set("nickname", ev.target.value)} />, true)}
              <span />
              {field("เบอร์โทร", "phone", <input aria-label="เบอร์โทร" inputMode="tel" placeholder="0812345678" className={`input w-full ${err("phone") ? "input-error" : ""}`} value={f.phone} onChange={(ev) => set("phone", ev.target.value)} />)}
              {field("อีเมล", "email", <input aria-label="อีเมล" type="email" placeholder="name@example.com" className={`input w-full ${err("email") ? "input-error" : ""}`} value={f.email} onChange={(ev) => set("email", ev.target.value)} />)}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="mb-2 font-semibold">การทำงาน</legend>
            <div className="grid grid-cols-2 gap-3">
              {field("สาขา", "siteId", (
                <select aria-label="สาขา" className={`select w-full ${err("siteId") ? "select-error" : ""}`} value={f.siteId} onChange={(ev) => set("siteId", ev.target.value)}>
                  <option value="" disabled>เลือกสาขา</option>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              ))}
              {field("ตำแหน่ง", "positionId", (
                <select aria-label="ตำแหน่ง" className={`select w-full ${err("positionId") ? "select-error" : ""}`} value={f.positionId} onChange={(ev) => set("positionId", ev.target.value)}>
                  <option value="" disabled>เลือกตำแหน่ง</option>
                  {positions.filter((p) => !p.inactive).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              ))}
            </div>
            <ShiftFields value={f.shift} onChange={(s) => set("shift", s)} errors={tried ? shift : { days: "", time: "" }} />
          </fieldset>

          <div className="flex justify-end gap-2 border-t border-base-300 pt-4">
            <Link href="/employees" className="btn btn-ghost" onClick={onBack ? (ev) => { ev.preventDefault(); onBack(); } : undefined}>ยกเลิก</Link>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy && <span className="loading loading-spinner loading-sm" />}
              บันทึกและส่งลิงก์ตั้ง PIN
            </button>
          </div>
        </form>
      )}
    </AppShell>
  );
}
