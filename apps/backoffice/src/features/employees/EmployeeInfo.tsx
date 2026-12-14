"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { thaiDate } from "../dashboard/thaiDate";
import type { Site } from "../shell/AppShell";
import type { Position } from "../applicants/types";
import { ageOn } from "../applicants/types";
import { formatIdCard, fullAddress } from "../applicants/ApplicantInfo";
import { ShiftFields } from "./ShiftFields";
import {
  TYPE_LABEL, currentTerm, daysLabel, daysLeft, overnight, shiftErrors, statusOf, timeLabel,
  type Employee, type Shift,
} from "./types";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

const none = <span className="text-muted">–</span>;

/** Days left, in amber when a week or less remains (employees.md, [เสนอ]). */
export function TermLeft({ employee: e, today }: { employee: Employee; today: string }) {
  const left = daysLeft(e, today);
  const status = statusOf(e, today);
  if (left === undefined || status !== "active") return null;
  return <span className={left <= 7 ? "font-semibold text-amber-700" : "text-muted"}>เหลือ {left} วัน</span>;
}

export function EmploymentInfo({ employee: e, sites, positions, today }: { employee: Employee; sites: Site[]; positions: Position[]; today: string }) {
  const t = currentTerm(e);
  return (
    <Section title="การจ้าง">
      <dl>
        <Row label="ประเภท">{TYPE_LABEL[e.type]}</Row>
        <Row label="สาขา">{sites.find((s) => s.id === e.siteId)?.name ?? e.siteId}</Row>
        <Row label="ตำแหน่ง">{positions.find((p) => p.id === e.positionId)?.name ?? e.positionId}</Row>
        {e.type === "temp" && t ? (
          <>
            <Row label="ช่วงจ้าง">{thaiDate(t.start)} – {thaiDate(t.end)} <TermLeft employee={e} today={today} /></Row>
            <Row label="ค่าแรง"><span className="font-medium tabular-nums">{t.rate}</span> บาท/ชม. <span className="text-muted">ล็อกตลอดช่วงนี้</span></Row>
          </>
        ) : (
          <Row label="ค่าแรง"><span className="text-muted">เงินเดือน อยู่ในระบบเงินเดือน</span></Row>
        )}
      </dl>
    </Section>
  );
}

/** The employee's shift, editable by HR (R5-Q1). A change applies from the next day. */
export function ShiftSection({
  employee: e, canEdit, initialEditing = false, onSave,
}: { employee: Employee; canEdit: boolean; initialEditing?: boolean; onSave: (s: Shift) => void }) {
  const [editing, setEditing] = useState(initialEditing);
  const [draft, setDraft] = useState(e.shift);
  const [tried, setTried] = useState(false);
  const errors = shiftErrors(draft);
  const shown = tried ? errors : { days: "", time: "" };

  if (editing) {
    return (
      <Section title="กะงาน">
        <form
          noValidate
          className="space-y-3 pt-1"
          onSubmit={(ev) => {
            ev.preventDefault();
            setTried(true);
            if (!errors.days && !errors.time) { onSave(draft); setEditing(false); }
          }}
        >
          <ShiftFields value={draft} onChange={setDraft} errors={shown} />
          <p className="text-xs text-muted">มีผลตั้งแต่พรุ่งนี้ กะของวันนี้ไม่เปลี่ยน</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(e.shift); setTried(false); setEditing(false); }}>ยกเลิก</button>
            <button type="submit" className="btn btn-primary btn-sm">บันทึกกะ</button>
          </div>
        </form>
      </Section>
    );
  }

  return (
    <Section title="กะงาน" aside={canEdit && <button type="button" className="btn btn-ghost btn-xs text-primary" onClick={() => setEditing(true)}>แก้ไข</button>}>
      <dl>
        <Row label="วันทำงาน">{daysLabel(e.shift.days)}</Row>
        <Row label="เวลา">
          <span className="tabular-nums">{timeLabel(e.shift)}</span>
          {overnight(e.shift) && <span className="text-muted"> ออกงานวันถัดไป</span>}
        </Row>
      </dl>
    </Section>
  );
}

/** Contact details; the full page adds what came from the application. */
export function ContactInfo({ employee: e, today, compact = false, applicantHref }: { employee: Employee; today: string; compact?: boolean; applicantHref?: string }) {
  return (
    <>
      <Section title="การติดต่อ">
        <dl>
          <Row label="เบอร์โทร"><span className="tabular-nums">{e.phone}</span></Row>
          <Row label="อีเมล">{e.email}</Row>
        </dl>
      </Section>
      {!compact && e.type === "temp" && (
        <Section title="ข้อมูลส่วนตัว" aside={applicantHref && <Link className="btn btn-ghost btn-xs text-primary" href={applicantHref}>ดูใบสมัครเดิม</Link>}>
          <dl>
            <Row label="วันเกิด">{e.birthDate ? <>{thaiDate(e.birthDate)} <span className="text-muted">(อายุ {ageOn(e.birthDate, today)} ปี)</span></> : none}</Row>
            <Row label="เลขบัตรประชาชน">{e.idCard ? <span className="tabular-nums">{formatIdCard(e.idCard)}</span> : none}</Row>
            <Row label="เชื้อชาติ / สัญชาติ">{e.race && e.nationality ? `${e.race} / ${e.nationality}` : none}</Row>
            <Row label="ศาสนา">{e.religion ?? none}</Row>
            <Row label="ที่อยู่">{e.address ? fullAddress(e.address) : none}</Row>
            <Row label="มีพาหนะส่วนตัว">{e.hasVehicle === undefined ? none : e.hasVehicle ? `มี${e.vehicle ? ` (${e.vehicle})` : ""}` : "ไม่มี"}</Row>
          </dl>
        </Section>
      )}
    </>
  );
}

/** Every stretch of work, newest first, with the wage locked for each. */
export function TermsTable({ employee: e, sites, positions }: { employee: Employee; sites: Site[]; positions: Position[] }) {
  if (e.terms.length === 0) return <p className="text-sm text-muted">พนักงานประจำไม่มีช่วงจ้าง</p>;
  return (
    <table className="table table-sm">
      <thead>
        <tr className="border-base-300 text-muted">
          <th>ช่วงวันที่</th><th>สาขา</th><th>ตำแหน่ง</th><th className="text-right">ค่าแรง</th><th>อนุมัติโดย</th>
        </tr>
      </thead>
      <tbody>
        {[...e.terms].reverse().map((t) => (
          <tr key={t.start} className="border-base-300">
            <td className="whitespace-nowrap">{thaiDate(t.start)} – {thaiDate(t.end)}</td>
            <td>{sites.find((s) => s.id === t.siteId)?.name ?? t.siteId}</td>
            <td>{positions.find((p) => p.id === t.positionId)?.name ?? t.positionId}</td>
            <td className="text-right tabular-nums">{t.rate}</td>
            <td className="text-muted">{t.approvedBy}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function EmployeeHistory({ employee }: { employee: Pick<Employee, "history"> }) {
  return (
    <ol className="space-y-3">
      {[...employee.history].reverse().map((h, i) => (
        <li key={i} className="grid grid-cols-[0.5rem_1fr] gap-3 text-sm">
          <span aria-hidden="true" className={`mt-1.5 size-2 rounded-full ${i === 0 ? "bg-primary" : "bg-base-300"}`} />
          <div>
            <p>{h.text}</p>
            <p className="text-xs text-muted">{h.by} · {thaiDate(h.at)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
