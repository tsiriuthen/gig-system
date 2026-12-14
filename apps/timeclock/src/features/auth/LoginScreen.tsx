"use client";

import { useState, type FormEvent } from "react";
import { PhoneInput, PinInput, FieldLabel } from "@gig/ui";
import { AuthLayout } from "./AuthLayout";
import { FormAlert } from "./FormAlert";

export type LoginError =
  /** Wrong phone or PIN. Never says which, so phone numbers can't be probed. */
  | { kind: "invalid_credentials"; attemptsLeft?: number }
  | { kind: "locked"; minutesLeft: number }
  /** Too many tries from this network in an hour. */
  | { kind: "rate_limited" }
  | { kind: "network" };

export interface LoginScreenProps {
  defaultPhone?: string;
  defaultPin?: string;
  submitting?: boolean;
  error?: LoginError | null;
  onSubmit?: (values: { phone: string; pin: string; remember: boolean }) => void;
}

const PIN_LENGTH = 6;

function errorMessage(error: LoginError) {
  switch (error.kind) {
    case "invalid_credentials":
      return error.attemptsLeft !== undefined && error.attemptsLeft <= 3
        ? `เบอร์โทรหรือ PIN ไม่ถูกต้อง เหลืออีก ${error.attemptsLeft} ครั้งก่อนบัญชีถูกล็อก 15 นาที`
        : "เบอร์โทรหรือ PIN ไม่ถูกต้อง";
    case "locked":
      return `บัญชีถูกล็อกชั่วคราวเพราะกรอก PIN ผิดหลายครั้ง ลองใหม่ได้ในอีก ${error.minutesLeft} นาที`;
    case "rate_limited":
      return "ลองเข้าสู่ระบบหลายครั้งเกินไป รอสักครู่แล้วลองใหม่";
    case "network":
      return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  }
}

export function LoginScreen({ defaultPhone = "", defaultPin = "", submitting = false, error = null, onSubmit }: LoginScreenProps) {
  const [phone, setPhone] = useState(defaultPhone.replace(/\D/g, "").slice(0, 10));
  const [pin, setPin] = useState(defaultPin);
  const [remember, setRemember] = useState(true);

  const locked = error?.kind === "locked";
  const canSubmit = phone.length === 10 && pin.length === PIN_LENGTH && !submitting && !locked;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) onSubmit?.({ phone, pin, remember });
  };

  return (
    <AuthLayout
      title="เข้าสู่ระบบลงเวลา"
      description="ใช้เบอร์โทรและ PIN 6 หลักที่ตั้งไว้ตอนเริ่มงาน"
      footer="ลืม PIN หรือยังไม่ได้ตั้ง? ติดต่อ HR เพื่อขอลิงก์ตั้ง PIN"
    >
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        {error && (
          <FormAlert id="login-error" tone={locked ? "warning" : "error"}>
            {errorMessage(error)}
          </FormAlert>
        )}

        <fieldset disabled={locked || submitting} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="phone" className="text-sm font-semibold">
              เบอร์โทร
            </FieldLabel>
            <PhoneInput id="phone" value={phone} onChange={setPhone} />
          </div>

          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="pin" className="text-sm font-semibold">
              PIN 6 หลัก
            </FieldLabel>
            <PinInput
              id="pin"
              value={pin}
              onChange={setPin}
              invalid={error?.kind === "invalid_credentials"}
              describedBy={error ? "login-error" : undefined}
            />
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" className="checkbox checkbox-primary checkbox-sm" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            จดจำเครื่องนี้ไว้ 30 วัน
          </label>
        </fieldset>

        <button type="submit" className="btn btn-primary h-14 text-[17px]" disabled={!canSubmit}>
          {submitting && <span className="loading loading-spinner loading-sm" />}
          {submitting ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
        </button>
      </form>
    </AuthLayout>
  );
}
