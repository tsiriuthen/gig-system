"use client";

import { useState } from "react";
import Link from "next/link";
import { daysBetween, waitLabel } from "../applicants/types";
import { thaiDate, thaiShortDate } from "../dashboard/thaiDate";
import { PinIcon } from "../shell/icons";
import {
  ACTION_LABEL, OFFSITE_STATUS, distance, distanceLabel, mapsUrl, shiftNote,
  type LatLng, type OffsiteRequest,
} from "./types";

/** One request with everything needed to decide it, and the buttons (layout B). */
export function OffsiteCard({
  request: r, siteName, siteLocation, today, decidable, initialRejecting = false, showErrors = false, onApprove, onReject,
}: {
  request: OffsiteRequest;
  siteName: string;
  siteLocation?: LatLng;
  today: string;
  /** False for the user's own request, or another site's. */
  decidable: boolean;
  initialRejecting?: boolean;
  showErrors?: boolean;
  onApprove: () => void;
  onReject: (reason: string) => void;
}) {
  const [rejecting, setRejecting] = useState(initialRejecting);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(showErrors);
  const missing = reason.trim() === "";
  const wait = daysBetween(r.date, today);
  const pending = r.status === "pending";
  const loc = r.location;
  const meters = loc && siteLocation ? distance(loc, siteLocation) : undefined;
  const titleId = `offsite-${r.id}`;

  return (
    <article aria-labelledby={titleId} className="rounded-box border border-base-300 bg-base-100 px-5 py-4">
      <header className="flex items-start gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 id={titleId} className="font-semibold">
              {r.firstName} {r.lastName}
              {r.nickname && <span className="font-normal text-muted"> ({r.nickname})</span>}
            </h3>
            <span className={`badge border-0 font-semibold ${r.action === "in" ? "bg-sky-100 text-sky-900" : "bg-orange-100 text-orange-900"}`}>{ACTION_LABEL[r.action]}</span>
          </div>
          <p className="text-xs text-muted tabular-nums">{r.employeeCode}</p>
        </div>
        <span className="ml-auto shrink-0 text-sm">
          {pending ? (
            <span className={`tabular-nums ${wait >= 1 ? "font-semibold text-amber-700" : "text-muted"}`}>รอ {waitLabel(wait)}</span>
          ) : (
            <span className={`badge border-0 font-semibold ${OFFSITE_STATUS[r.status].tone}`}>{OFFSITE_STATUS[r.status].label}</span>
          )}
        </span>
      </header>

      {/* Plain utilities only: each row is its own flex line, spaced by space-y-3. */}
      <dl className="mt-4 space-y-3 text-sm">
        <div className="flex gap-4">
          <dt className="w-16 shrink-0 text-muted">เวลา</dt>
          <dd className="min-w-0">
            <span className="font-medium tabular-nums">{r.time}</span> {thaiShortDate(r.date)} · {siteName}
            <span className="text-muted"> · {shiftNote(r)}</span>
          </dd>
        </div>
        <div className="flex gap-4">
          <dt className="w-16 shrink-0 text-muted">ตำแหน่ง</dt>
          <dd className="min-w-0 space-y-1">
            {loc ? (
              <>
                <p>{meters !== undefined ? <>ห่างจาก{siteName} <span className="font-medium">{distanceLabel(meters)}</span></> : "ไม่มีพิกัดของสาขา"}</p>
                <a href={mapsUrl(loc)} target="_blank" rel="noopener noreferrer" className="link link-primary flex w-fit items-center gap-1 whitespace-nowrap no-underline hover:underline">
                  <PinIcon className="size-4 shrink-0" />
                  <span>เปิดใน Google Maps</span>
                </a>
              </>
            ) : (
              <span className="text-muted">พนักงานไม่ได้ให้สิทธิ์ตำแหน่ง</span>
            )}
          </dd>
        </div>
        <div className="flex gap-4">
          <dt className="w-16 shrink-0 text-muted">เหตุผล</dt>
          <dd className="min-w-0">{r.reason}</dd>
        </div>
      </dl>

      {!pending && r.decision && (
        <div className={`mt-3 rounded-box px-3 py-2 text-sm ${r.status === "approved" ? "bg-green-50 text-green-950" : "bg-base-200"}`}>
          <p>
            {OFFSITE_STATUS[r.status].label}โดย {r.decision.by} · {thaiDate(r.decision.at)}
          </p>
          {r.decision.note && <p className="mt-0.5">{r.decision.note}</p>}
          <p className="mt-1 text-xs text-muted">
            เปลี่ยนผลไม่ได้ ถ้าตัดสินผิดให้แก้ที่<Link href="/time-entries" className="link">รายการลงเวลา</Link>
          </p>
        </div>
      )}

      {pending && !decidable && (
        <p className="mt-3 rounded-box bg-base-200 px-3 py-2 text-sm text-muted">
          {r.requesterUser ? "คำขอของคุณเอง รอผู้บริหารคนอื่นในทีมหรือ HR อนุมัติ" : "รอผู้บริหารของสาขานี้หรือ HR อนุมัติ"}
        </p>
      )}

      {pending && decidable && (rejecting ? (
        <form
          className="mt-3 space-y-4 border-t border-base-300 pt-3"
          onSubmit={(e) => { e.preventDefault(); setTried(true); if (!missing) onReject(reason.trim()); }}
        >
          <label className="block">
            <span className="mb-1 block text-sm font-medium">เหตุผลที่ไม่อนุมัติ <span className="font-normal text-muted">พนักงานจะเห็นข้อความนี้</span></span>
            <textarea
              className={`textarea w-full ${tried && missing ? "textarea-error" : ""}`}
              rows={2}
              maxLength={300}
              placeholder="ตัวอย่าง อยู่ห่างร้านมาก ยังไม่ได้เริ่มงาน"
              value={reason}
              autoFocus
              aria-invalid={tried && missing}
              onChange={(e) => setReason(e.target.value)}
            />
            {tried && missing && <span className="mt-1 block text-sm text-red-700">ใส่เหตุผล</span>}
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setRejecting(false); setTried(false); }}>ยกเลิก</button>
            <button type="submit" className="btn btn-primary btn-sm">ไม่อนุมัติ</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRejecting(true)}>ไม่อนุมัติ</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onApprove}>อนุมัติ</button>
        </div>
      ))}
    </article>
  );
}
