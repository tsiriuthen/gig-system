"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FieldLabel } from "@gig/ui";
import { AlertIcon, BackIcon, CheckIcon } from "../clock/icons";
import type { ClockStatus } from "../clock/HomeScreen";
import { stationActionText, type StationAction } from "./StationScreen";

export type StationCodeStep = "code" | "pin" | "action" | "done";

export type StationCodeError =
  | { kind: "code_not_found" }
  | { kind: "wrong_pin"; attemptsLeft: number }
  | { kind: "locked"; minutesLeft: number }
  | { kind: "outside_hours" }
  | { kind: "network" }
  /** Anything else the server refused, with its message. */
  | { kind: "refused"; detail: string };

export interface StationCodeScreenProps {
  siteName: string;
  now: string;
  step: StationCodeStep;
  /** Found after step 1; its status decides which actions are allowed. */
  employee?: { name: string; code: string; status: ClockStatus };
  defaultCode?: string;
  defaultPin?: string;
  error?: StationCodeError | null;
  submitting?: boolean;
  /** Shown on step "done". */
  result?: { action: StationAction; time: string; late?: boolean };
  /** Seconds until the screen clears itself and returns to the QR. */
  idleSecondsLeft?: number;
  onLookup?: (code: string) => void;
  onPin?: (pin: string) => void;
  onAction?: (action: StationAction) => void;
}

const CODE_PREFIX = "EMP-";
const CODE_DIGITS = 4;
const PIN_DIGITS = 6;

/** Which actions make sense from the employee's current status. */
const allowed: Record<ClockStatus, StationAction[]> = {
  off_duty: ["clock_in"],
  on_duty: ["clock_out", "break_start"],
  on_break: ["break_end", "clock_out"],
};

const errorText = (e: StationCodeError) => {
  switch (e.kind) {
    case "code_not_found":
      return "ไม่พบรหัสพนักงานนี้ ตรวจสอบรหัสแล้วลองอีกครั้ง";
    case "wrong_pin":
      return `PIN ไม่ถูกต้อง เหลือโอกาสอีก ${e.attemptsLeft} ครั้ง`;
    case "locked":
      return `ใส่ PIN ผิดหลายครั้ง บัญชีถูกล็อกชั่วคราว ลองใหม่ใน ${e.minutesLeft} นาที`;
    case "outside_hours":
      return "วันนี้ไม่อยู่ในกะของคุณ ถ้าคิดว่าไม่ถูกต้อง แจ้งหัวหน้างาน";
    case "network":
      return "เชื่อมต่อไม่ได้ ลองอีกครั้ง ถ้ายังไม่ได้ แจ้งหัวหน้างาน";
    case "refused":
      return e.detail;
  }
};

export function StationCodeScreen({
  siteName,
  now,
  step,
  employee,
  defaultCode = "",
  defaultPin = "",
  error = null,
  submitting = false,
  result,
  idleSecondsLeft = 30,
  onLookup,
  onPin,
  onAction,
}: StationCodeScreenProps) {
  const [code, setCode] = useState(defaultCode);
  const [pin, setPin] = useState(defaultPin);

  const typing = step === "code" || step === "pin";
  const value = step === "code" ? code : pin;
  const max = step === "code" ? CODE_DIGITS : PIN_DIGITS;
  const setValue = (v: string) => (step === "code" ? setCode : setPin)(v.replace(/\D/g, "").slice(0, max));
  const complete = value.length === max;
  const locked = error?.kind === "locked";

  const next = (event?: FormEvent) => {
    event?.preventDefault();
    if (!complete || submitting || locked) return;
    if (step === "code") onLookup?.(code);
    else onPin?.(pin);
  };

  return (
    <div className="flex h-full flex-col bg-base-200 text-base-content">
      <header className="flex items-center justify-between border-b border-base-300 bg-base-100 px-12 py-5">
        <Link href="/station" className="btn btn-ghost h-12 gap-2 text-lg">
          <BackIcon className="size-6" />
          กลับไปหน้า QR
        </Link>
        <div className="flex items-center gap-6 text-lg">
          <span className="text-muted">{siteName}</span>
          <span className="text-2xl font-bold tabular-nums">{now}</span>
        </div>
      </header>

      {step === "done" && result && employee ? (
        <main role="status" className="flex flex-1 flex-col items-center justify-center gap-4 bg-success p-12 text-center text-success-content">
          <div className="mb-2 flex size-28 items-center justify-center rounded-full bg-success-content text-success">
            <CheckIcon className="size-16" strokeWidth={2.4} />
          </div>
          <p className="text-3xl font-semibold">{employee.name}</p>
          <h1 className="text-5xl font-bold">{stationActionText[result.action]}แล้ว</h1>
          <p className="text-8xl font-bold tabular-nums">{result.time}</p>
          {result.late && <p className="rounded-full bg-warning px-5 py-2 text-xl font-semibold text-warning-content">สาย</p>}
          <p className="mt-4 text-lg text-success-content/80">กลับหน้า QR อัตโนมัติใน 3 วินาที</p>
        </main>
      ) : (
        <main className="grid flex-1 grid-cols-[1fr_420px] gap-12 p-12">
          <section className="flex flex-col gap-8 rounded-3xl bg-base-100 p-10">
            <h1 className="text-3xl font-bold">ลงเวลาด้วยรหัสพนักงาน</h1>

            <ol className="steps steps-horizontal w-full text-base">
              {["รหัสพนักงาน", "PIN", "เลือกการลงเวลา"].map((label, i) => {
                const index = ["code", "pin", "action"].indexOf(step);
                return (
                  <li key={label} className={`step ${i <= index ? "step-primary" : ""}`} aria-current={i === index ? "step" : undefined}>
                    {label}
                  </li>
                );
              })}
            </ol>

            {error && (
              <div role="alert" className="alert alert-error items-start rounded-2xl border-0 text-lg">
                <AlertIcon className="mt-0.5 size-6 shrink-0" />
                <span>{errorText(error)}</span>
              </div>
            )}

            {employee && step !== "code" && (
              <div className="flex items-center gap-3 rounded-2xl bg-accent px-5 py-4 text-lg text-accent-content">
                <CheckIcon className="size-6 shrink-0" />
                <span>
                  พบ: <span className="font-semibold">{employee.name}</span> ({employee.code})
                </span>
              </div>
            )}

            {typing && (
              <form onSubmit={next} className="flex flex-col gap-3">
                <FieldLabel htmlFor="station-input" className="text-xl font-semibold">
                  {step === "code" ? "รหัสพนักงาน" : `PIN ${PIN_DIGITS} หลัก`}
                </FieldLabel>
                <div className={`input h-24 w-full gap-0 text-5xl font-semibold ${error && error.kind !== "network" ? "input-error" : ""}`}>
                  {step === "code" && <span className="text-muted">{CODE_PREFIX}</span>}
                  <input
                    id="station-input"
                    autoFocus
                    autoComplete="off"
                    inputMode="numeric"
                    type={step === "pin" ? "password" : "text"}
                    maxLength={max}
                    disabled={submitting || locked}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder={step === "code" ? "0142" : ""}
                    className="grow tracking-[0.3em] tabular-nums placeholder:text-base-300"
                    aria-invalid={!!error || undefined}
                  />
                </div>
                <p className="text-lg text-muted">
                  {step === "code" ? "พิมพ์ตัวเลข 4 หลักท้ายรหัสพนักงาน" : "PIN จะไม่แสดงบนจอ"}
                </p>
              </form>
            )}

            {step === "action" && employee && (
              <div className="flex flex-col gap-4">
                <h2 className="text-xl font-semibold">เลือกการลงเวลา</h2>
                <div className="grid grid-cols-2 gap-4">
                  {(["clock_in", "clock_out", "break_start", "break_end"] as const).map((a) => {
                    const enabled = allowed[employee.status].includes(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        disabled={!enabled || submitting}
                        onClick={() => onAction?.(a)}
                        className={`btn h-24 text-2xl ${a === "clock_in" || a === "clock_out" ? "btn-primary" : "border-base-300 bg-base-100"}`}
                      >
                        {stationActionText[a]}
                      </button>
                    );
                  })}
                </div>
                <p className="text-lg text-muted">ปุ่มที่ใช้ไม่ได้ตามสถานะตอนนี้จะถูกปิดไว้ เช่น ยังไม่เข้างานจะกดออกงานไม่ได้</p>
              </div>
            )}

            <p className="mt-auto text-muted">ถ้าไม่มีการกดใดๆ จะกลับหน้า QR ใน {idleSecondsLeft} วินาที และล้างข้อมูลที่กรอก</p>
          </section>

          <Keypad
            disabled={!typing || submitting || locked}
            canSubmit={complete && !submitting && !locked}
            submitting={submitting}
            submitLabel={step === "code" ? "ถัดไป" : "ยืนยัน"}
            onDigit={(d) => setValue(value + d)}
            onDelete={() => setValue(value.slice(0, -1))}
            onSubmit={() => next()}
          />
        </main>
      )}
    </div>
  );
}

function Keypad({
  disabled,
  canSubmit,
  submitting,
  submitLabel,
  onDigit,
  onDelete,
  onSubmit,
}: {
  disabled: boolean;
  canSubmit: boolean;
  submitting: boolean;
  submitLabel: string;
  onDigit: (d: string) => void;
  onDelete: () => void;
  onSubmit: () => void;
}) {
  const key = "btn h-24 border-base-300 bg-base-100 text-4xl font-semibold";
  return (
    <section aria-label="แป้นตัวเลข" className="grid grid-cols-3 content-start gap-4">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
        <button key={d} type="button" className={key} disabled={disabled} onClick={() => onDigit(d)}>
          {d}
        </button>
      ))}
      <button type="button" className={`${key} text-2xl`} disabled={disabled} onClick={onDelete}>
        ลบ
      </button>
      <button type="button" className={key} disabled={disabled} onClick={() => onDigit("0")}>
        0
      </button>
      <button type="button" className="btn btn-primary h-24 text-2xl" disabled={!canSubmit} onClick={onSubmit}>
        {submitting ? <span className="loading loading-spinner" /> : submitLabel}
      </button>
    </section>
  );
}
