import type { ReactNode } from "react";
import type { Site } from "../shell/AppShell";
import { thaiDate } from "../dashboard/thaiDate";
import { DAY_LABELS, TIME_SLOT_LABELS, ageOn, type Applicant } from "./types";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted">{title}</h3>
      <dl>{children}</dl>
    </section>
  );
}

export const fullAddress = (a: Applicant["address"]) =>
  [a.line1, a.line2, a.subdistrict, a.district, a.province, a.zip].filter(Boolean).join(" ");

/** Everything the applicant sent from the Recruit form. `compact` (the drawer) leaves out personal details and address. */
export function ApplicantInfo({ applicant: ap, sites, today, compact = false }: { applicant: Applicant; sites: Site[]; today: string; compact?: boolean }) {
  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? id;
  const none = <span className="text-muted">–</span>;
  return (
    <div className="space-y-5">
      <Section title="การติดต่อ">
        <Row label="เบอร์โทร"><span className="tabular-nums">{ap.phone}</span></Row>
        <Row label="อีเมล">{ap.email}</Row>
        <Row label="LINE ID">{ap.lineId ?? none}</Row>
      </Section>

      {!compact && (
        <Section title="ข้อมูลส่วนตัว">
          <Row label="วันเกิด">{thaiDate(ap.birthDate)} <span className="text-muted">(อายุ {ageOn(ap.birthDate, today)} ปี)</span></Row>
          <Row label="ที่อยู่">{fullAddress(ap.address)}</Row>
        </Section>
      )}

      <Section title="ความพร้อมทำงาน">
        <Row label="สถานที่ที่สะดวก">
          <span className="flex flex-wrap gap-1">
            {ap.preferredSites.map((id) => <span key={id} className="badge badge-ghost">{siteName(id)}</span>)}
          </span>
        </Row>
        <Row label="วันที่สะดวก">{ap.days.map((d) => DAY_LABELS[d]).join(" ")}</Row>
        <Row label="ช่วงเวลา">{ap.times.map((t) => TIME_SLOT_LABELS[t]).join(", ")}</Row>
        <Row label="พาหนะส่วนตัว">{ap.hasVehicle ? "มี" : "ไม่มี"}</Row>
      </Section>

      <Section title="ประสบการณ์">
        <p className={`text-sm ${compact ? "line-clamp-3" : ""}`}>{ap.experience ?? <span className="text-muted">ไม่ได้กรอก</span>}</p>
      </Section>
    </div>
  );
}

/** Who did what, newest first. */
export function ApplicantHistory({ applicant }: { applicant: Applicant }) {
  return (
    <ol className="space-y-3">
      {[...applicant.history].reverse().map((h, i) => (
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
