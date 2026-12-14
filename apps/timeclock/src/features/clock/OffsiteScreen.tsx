"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FieldLabel } from "@gig/ui";
import { AlertIcon, CheckIcon, PinIcon } from "./icons";
import { TopBar } from "./MobileChrome";

export type OffsiteAction = "clock_in" | "clock_out";

export type LocationState =
  | { state: "locating" }
  | { state: "located"; lat: number; lng: number; accuracy: number }
  | { state: "denied" }
  | { state: "unavailable" };

export type OffsiteResult =
  | { kind: "success"; requestNo: string }
  | { kind: "outside_hours" }
  /** There is already a request waiting for this action. */
  | { kind: "already_pending" }
  | { kind: "network" }
  /** Anything else the server refused, with its message (e.g. clocking out while not clocked in). */
  | { kind: "refused"; detail: string };

export interface OffsiteScreenProps {
  /** Sites this employee belongs to. */
  sites: { id: string; name: string }[];
  /** Pre-selects the action the employee most likely needs. */
  defaultAction?: OffsiteAction;
  defaultSiteId?: string;
  defaultReason?: string;
  location: LocationState;
  showErrors?: boolean;
  submitting?: boolean;
  result?: OffsiteResult | null;
  onSubmit?: (values: { action: OffsiteAction; siteId: string; reason: string }) => void;
}

const REASON_MIN = 10;
const REASON_MAX = 300;
const actionText = { clock_in: "เข้างาน", clock_out: "ออกงาน" } as const;

export function OffsiteScreen({
  sites,
  defaultAction = "clock_in",
  defaultSiteId = sites.length === 1 ? sites[0].id : "",
  defaultReason = "",
  location,
  showErrors = false,
  submitting = false,
  result = null,
  onSubmit,
}: OffsiteScreenProps) {
  const [action, setAction] = useState<OffsiteAction>(defaultAction);
  const [siteId, setSiteId] = useState(defaultSiteId);
  const [reason, setReason] = useState(defaultReason);
  const [touched, setTouched] = useState(showErrors);

  const errors = {
    siteId: siteId ? undefined : "เลือกสถานที่ที่สังกัดงานนี้",
    reason: reason.trim().length >= REASON_MIN ? undefined : `เขียนเหตุผลอย่างน้อย ${REASON_MIN} ตัวอักษร ให้ผู้บริหารเข้าใจว่าไปทำอะไรที่ไหน`,
  };
  const shown = touched ? errors : { siteId: undefined, reason: undefined };
  const siteName = sites.find((s) => s.id === siteId)?.name;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!errors.siteId && !errors.reason) onSubmit?.({ action, siteId, reason: reason.trim() });
  };

  if (result?.kind === "success") {
    return (
      <div className="flex min-h-full flex-col bg-base-200 text-base-content">
        <main className="flex flex-1 flex-col items-center px-6 pt-20 text-center" role="status">
          <div className="mb-6 flex size-24 items-center justify-center rounded-full bg-info text-info-content">
            <CheckIcon className="size-14" strokeWidth={2.4} />
          </div>
          <h1 className="text-3xl font-bold">ส่งคำขอแล้ว</h1>
          <p className="mt-3 max-w-80 text-[17px] leading-relaxed text-muted">
            รอทีมผู้บริหารของ{siteName}อนุมัติ ชั่วโมงจะนับหลังได้รับอนุมัติแล้วเท่านั้น ดูสถานะได้ในหน้าประวัติ
          </p>
          <dl className="mt-8 w-full divide-y divide-base-300 rounded-2xl bg-base-100 px-5 text-left">
            {[
              ["เลขที่คำขอ", result.requestNo],
              ["ขอ", actionText[action]],
              ["สถานที่", siteName ?? "-"],
              ["สถานะ", "รออนุมัติ"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </main>
        <footer className="flex flex-col gap-3 px-5 pb-8 pt-4">
          <Link href="/history" className="btn btn-primary h-14 text-lg">
            ดูประวัติ
          </Link>
          <Link href="/" className="btn h-14 border-base-300 bg-base-100 text-lg">
            กลับหน้าหลัก
          </Link>
        </footer>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-base-200 text-base-content">
      <TopBar title="ลงเวลานอกสถานที่" />
      <form className="flex flex-1 flex-col" onSubmit={submit} noValidate>
        <main className="flex flex-1 flex-col gap-5 px-5 pb-5">
          <p className="rounded-2xl bg-info p-4 text-sm leading-relaxed text-info-content">
            คำขอนี้จะส่งให้ทีมผู้บริหารของสถานที่อนุมัติ ชั่วโมงจะนับหลังได้รับอนุมัติแล้วเท่านั้น
          </p>

          {result && (
            <div role="alert" className="alert alert-error items-start rounded-xl border-0 text-sm leading-relaxed">
              <AlertIcon className="mt-0.5 size-5 shrink-0" />
              <span>
                {result.kind === "outside_hours" &&
                  "วันนี้ไม่อยู่ในกะของคุณ ส่งคำขอนอกสถานที่ได้เฉพาะวันที่มีกะ"}
                {result.kind === "already_pending" && `มีคำขอ${actionText[action]}ที่รออนุมัติอยู่แล้ว ไม่ต้องส่งซ้ำ`}
                {result.kind === "network" && "ส่งคำขอไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง ข้อมูลที่กรอกไว้ยังอยู่"}
                {result.kind === "refused" && result.detail}
              </span>
            </div>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">ต้องการ</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["clock_in", "clock_out"] as const).map((a) => (
                <label key={a} className="flex h-13 cursor-pointer items-center justify-center rounded-field border border-base-300 bg-base-100 font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
                  <input type="radio" name="action" className="sr-only" checked={action === a} onChange={() => setAction(a)} />
                  {actionText[a]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2" aria-describedby={shown.siteId ? "site-error" : undefined}>
            <legend className="mb-2 text-sm font-semibold">
              สังกัดสถานที่<span className="text-red-700"> *</span>
            </legend>
            <div className="flex flex-col gap-2">
              {sites.map((s) => (
                <label key={s.id} className={`flex h-13 cursor-pointer items-center gap-3 rounded-field border bg-base-100 px-4 font-medium has-checked:border-primary has-checked:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${shown.siteId ? "border-red-600" : "border-base-300"}`}>
                  <input type="radio" name="site" className="radio radio-primary radio-sm" checked={siteId === s.id} onChange={() => setSiteId(s.id)} />
                  {s.name}
                </label>
              ))}
            </div>
            {shown.siteId && (
              <p id="site-error" className="text-sm font-medium text-red-700">
                {shown.siteId}
              </p>
            )}
          </fieldset>

          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">ตำแหน่งปัจจุบัน</h2>
            <div className="flex items-start gap-3 rounded-2xl border border-base-300 bg-base-100 p-4">
              <PinIcon className={`mt-0.5 size-5 shrink-0 ${location.state === "located" ? "text-primary" : "text-muted"}`} />
              <div className="flex flex-col gap-0.5 text-sm">
                {location.state === "locating" && (
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="loading loading-spinner loading-xs" /> กำลังหาตำแหน่ง…
                  </span>
                )}
                {location.state === "located" && (
                  <>
                    <span className="font-semibold">บันทึกพิกัดแล้ว</span>
                    <span className="tabular-nums text-muted">
                      {location.lat.toFixed(4)}, {location.lng.toFixed(4)} · แม่นยำ ±{location.accuracy} ม.
                    </span>
                  </>
                )}
                {location.state === "denied" && <span className="font-semibold">ไม่ได้ให้สิทธิ์ตำแหน่ง</span>}
                {location.state === "unavailable" && <span className="font-semibold">หาตำแหน่งไม่ได้</span>}
                <span className="text-muted">
                  {location.state === "located" || location.state === "locating"
                    ? "ใช้เป็นหลักฐานประกอบการอนุมัติ"
                    : "ยังส่งคำขอได้ แต่ผู้บริหารจะไม่เห็นพิกัดประกอบการอนุมัติ"}
                </span>
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="reason">
              เหตุผล<span className="text-red-700"> *</span>
            </FieldLabel>
            <textarea
              id="reason"
              rows={4}
              maxLength={REASON_MAX}
              placeholder="ตัวอย่าง ไปช่วยจัดบูธงานอีเวนต์ที่ศูนย์ประชุมตามที่หัวหน้ามอบหมาย"
              className={`textarea w-full text-[15px] ${shown.reason ? "textarea-error" : ""}`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-invalid={!!shown.reason || undefined}
              aria-describedby={shown.reason ? "reason-error" : "reason-hint"}
            />
            {shown.reason ? (
              <p id="reason-error" className="text-sm font-medium text-red-700">
                {shown.reason}
              </p>
            ) : (
              <p id="reason-hint" className="text-sm text-muted">
                {reason.length}/{REASON_MAX} ตัวอักษร
              </p>
            )}
          </div>
        </main>

        <footer className="sticky bottom-0 border-t border-base-300 bg-base-100 px-5 pb-6 pt-3">
          <button type="submit" className="btn btn-primary h-14 w-full text-lg" disabled={submitting}>
            {submitting && <span className="loading loading-spinner loading-sm" />}
            {submitting ? "กำลังส่ง…" : `ส่งคำขอ${actionText[action]}`}
          </button>
        </footer>
      </form>
    </div>
  );
}
