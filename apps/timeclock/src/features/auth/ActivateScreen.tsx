"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { PinInput, FieldLabel } from "@gig/ui";
import { AuthLayout } from "./AuthLayout";
import { FormAlert } from "./FormAlert";
import { isWeakPin } from "./pin-rules";

export type ActivateStatus =
  /** Link is valid; show the set-PIN form. */
  | "ready"
  /** PIN was set and the employee is signed in. */
  | "success"
  /** Link passed its expiry time. */
  | "expired"
  /** Link was already used once. */
  | "used"
  /** Unknown link, or HR sent a newer one that replaced it. */
  | "invalid";

export interface ActivateScreenProps {
  status: ActivateStatus;
  /** Who the link belongs to, shown so people know it is theirs. */
  employee?: { name: string; maskedPhone: string };
  defaultPin?: string;
  defaultConfirm?: string;
  submitting?: boolean;
  networkError?: boolean;
  /** The API turned the PIN down, e.g. a rule this page does not check. */
  pinError?: string;
  onSubmit?: (pin: string) => void;
}

const PIN_LENGTH = 6;

export function ActivateScreen({
  status,
  employee,
  defaultPin = "",
  defaultConfirm = "",
  submitting = false,
  networkError = false,
  pinError,
  onSubmit,
}: ActivateScreenProps) {
  const [pin, setPin] = useState(defaultPin);
  const [confirm, setConfirm] = useState(defaultConfirm);

  if (status === "expired" || status === "used" || status === "invalid") {
    const text = {
      expired: ["ลิงก์หมดอายุแล้ว", "ลิงก์ตั้ง PIN ใช้ได้ภายใน 72 ชั่วโมง ติดต่อ HR เพื่อขอลิงก์ใหม่"],
      used: ["ลิงก์นี้ถูกใช้ไปแล้ว", "ถ้าตั้ง PIN ไว้แล้ว เข้าสู่ระบบด้วยเบอร์โทรและ PIN ได้เลย ถ้าลืม PIN ให้ติดต่อ HR เพื่อขอลิงก์ใหม่"],
      invalid: ["ลิงก์นี้ใช้ไม่ได้", "ถ้า HR ส่งลิงก์ใหม่มาแล้ว ให้ใช้ลิงก์ในอีเมลล่าสุด หรือติดต่อ HR เพื่อขอลิงก์ใหม่"],
    }[status];
    return (
      <AuthLayout title={text[0]} description={text[1]}>
        <Link href="/login" className="btn btn-primary h-14 text-[17px]">
          ไปหน้าเข้าสู่ระบบ
        </Link>
      </AuthLayout>
    );
  }

  if (status === "success") {
    return (
      <AuthLayout title="ตั้ง PIN เรียบร้อย" description={employee ? `ยินดีต้อนรับ ${employee.name} ระบบเข้าสู่ระบบให้แล้ว` : undefined}>
        <FormAlert tone="success">ครั้งต่อไปให้ใช้เบอร์โทรและ PIN นี้เข้าสู่ระบบ อย่าบอก PIN กับใคร</FormAlert>
        <Link href="/" className="btn btn-primary h-14 text-[17px]">
          เริ่มใช้งาน
        </Link>
      </AuthLayout>
    );
  }

  const weak = pin.length === PIN_LENGTH && isWeakPin(pin);
  const mismatch = confirm.length === PIN_LENGTH && confirm !== pin;
  const canSubmit = pin.length === PIN_LENGTH && !weak && confirm === pin && !submitting;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) onSubmit?.(pin);
  };

  return (
    <AuthLayout
      title="ตั้ง PIN สำหรับลงเวลา"
      description={
        employee && (
          <>
            สำหรับ <span className="font-semibold text-base-content">{employee.name}</span> · {employee.maskedPhone}
          </>
        )
      }
      footer="ไม่ใช่คุณ? อย่าตั้ง PIN และแจ้ง HR"
    >
      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        {networkError && <FormAlert>เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่</FormAlert>}
        {pinError && <FormAlert>{pinError}</FormAlert>}

        <fieldset disabled={submitting} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="new-pin" className="text-sm font-semibold">
              PIN 6 หลัก
            </FieldLabel>
            <PinInput id="new-pin" value={pin} onChange={setPin} autoComplete="new-password" invalid={weak} describedBy="new-pin-hint" />
            <p id="new-pin-hint" className={`text-sm ${weak ? "font-medium text-red-700" : "text-muted"}`}>
              {weak ? "PIN นี้เดาง่ายเกินไป ห้ามใช้ตัวเลขซ้ำหรือเรียงกัน" : "ห้ามใช้ตัวเลขซ้ำกันทั้งหมด หรือเรียงกัน เช่น 123456"}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="confirm-pin" className="text-sm font-semibold">
              ยืนยัน PIN อีกครั้ง
            </FieldLabel>
            <PinInput
              id="confirm-pin"
              value={confirm}
              onChange={setConfirm}
              autoComplete="new-password"
              invalid={mismatch}
              describedBy={mismatch ? "confirm-pin-error" : undefined}
            />
            {mismatch && (
              <p id="confirm-pin-error" className="text-sm font-medium text-red-700">
                PIN สองช่องไม่ตรงกัน
              </p>
            )}
          </div>
        </fieldset>

        <button type="submit" className="btn btn-primary h-14 text-[17px]" disabled={!canSubmit}>
          {submitting && <span className="loading loading-spinner loading-sm" />}
          {submitting ? "กำลังบันทึก…" : "ตั้ง PIN"}
        </button>
      </form>
    </AuthLayout>
  );
}
