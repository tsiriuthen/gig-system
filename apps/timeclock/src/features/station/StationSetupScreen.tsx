"use client";

import { FieldLabel } from "@gig/ui";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export type StationSetupError = "invalid_code" | "expired_code" | "rate_limited" | "network";

export interface StationSetupScreenProps {
  /** "success" once the code was accepted and the device is tied to a site. */
  status?: "ready" | "success";
  /** Site the device was registered to; shown on success. */
  siteName?: string;
  defaultCode?: string;
  submitting?: boolean;
  error?: StationSetupError | null;
  onSubmit?: (code: string) => void;
}

const CODE_LENGTH = 8;

/** Keep letters and digits only, upper-case, and show as XXXX-XXXX. */
function formatCode(raw: string) {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

const errorText: Record<StationSetupError, string> = {
  invalid_code: "รหัสไม่ถูกต้อง ตรวจสอบรหัสที่ได้จาก HR แล้วลองอีกครั้ง",
  expired_code: "รหัสนี้หมดอายุแล้ว (ใช้ได้ภายใน 24 ชั่วโมง) ขอรหัสใหม่จาก HR ใน backoffice",
  rate_limited: "ลองรหัสหลายครั้งเกินไป รอสักครู่แล้วลองใหม่",
  network: "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตของเครื่องนี้แล้วลองใหม่",
};

export function StationSetupScreen({
  status = "ready",
  siteName,
  defaultCode = "",
  submitting = false,
  error = null,
  onSubmit,
}: StationSetupScreenProps) {
  const [code, setCode] = useState(formatCode(defaultCode));
  const raw = code.replace("-", "");
  const canSubmit = raw.length === CODE_LENGTH && !submitting;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) onSubmit?.(raw);
  };

  return (
    <div className="flex h-full items-center justify-center bg-base-200 p-12 text-base-content">
      <section className="card w-full max-w-xl border border-base-300 bg-base-100">
        <div className="card-body gap-7 p-12">
          {status === "success" ? (
            <>
              <div className="flex size-20 items-center justify-center rounded-full bg-success text-success-content">
                <svg role="img" aria-label="สำเร็จ" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-11">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </div>
              <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-bold">ลงทะเบียนเครื่องเรียบร้อย</h1>
                <p className="text-lg text-muted">
                  เครื่องนี้ผูกกับ <span className="font-semibold text-base-content">{siteName}</span> แล้ว
                  ไม่ต้องลงทะเบียนอีก จนกว่า HR จะยกเลิกเครื่องใน backoffice
                </p>
              </div>
              <Link href="/station" className="btn btn-primary h-16 text-xl">
                เปิดหน้าลงเวลา
              </Link>
            </>
          ) : (
            <form className="flex flex-col gap-7" onSubmit={handleSubmit} noValidate>
              <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-bold">ลงทะเบียนเครื่องลงเวลา</h1>
                <p className="text-lg leading-relaxed text-muted">
                  ใส่รหัส 8 ตัวที่ HR สร้างใน backoffice เพื่อผูกเครื่องคอมนี้กับสถานที่ ทำครั้งเดียวต่อเครื่อง
                </p>
              </div>

              {error && (
                <div id="setup-error" role="alert" className="alert alert-error rounded-xl border-0 text-base">
                  {errorText[error]}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <FieldLabel htmlFor="setup-code" className="text-lg font-semibold">
                  รหัสลงทะเบียน
                </FieldLabel>
                <input
                  id="setup-code"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="ตัวอย่าง K7P2-9QXM"
                  value={code}
                  disabled={submitting}
                  aria-invalid={error === "invalid_code" || error === "expired_code" || undefined}
                  aria-describedby={error ? "setup-error" : undefined}
                  onChange={(e) => setCode(formatCode(e.target.value))}
                  className={`input h-20 w-full text-center font-mono text-4xl font-semibold tracking-[0.2em] placeholder:font-sans placeholder:text-xl placeholder:font-normal placeholder:tracking-normal ${
                    error === "invalid_code" || error === "expired_code" ? "input-error" : ""
                  }`}
                />
              </div>

              <button type="submit" className="btn btn-primary h-16 text-xl" disabled={!canSubmit}>
                {submitting && <span className="loading loading-spinner" />}
                {submitting ? "กำลังตรวจสอบรหัส…" : "ลงทะเบียน"}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
