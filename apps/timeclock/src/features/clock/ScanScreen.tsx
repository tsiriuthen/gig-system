import Link from "next/link";
import type { ReactNode } from "react";
import { CameraOffIcon, KeypadIcon } from "./icons";
import { TopBar } from "./MobileChrome";

export type CameraState =
  /** Asking for permission / starting the camera. */
  | "starting"
  /** Camera live, looking for a QR. */
  | "scanning"
  /** QR found, sending it to the server. */
  | "sending"
  | "permission_denied"
  /** No camera on this device, or it is in use by another app. */
  | "unavailable"
  /** The QR reader could not load (both BarcodeDetector and the jsQR fallback failed). */
  | "unsupported";

export interface ScanScreenProps {
  /** What this scan will record, worked out from the employee's current status. */
  nextAction: "clock_in" | "clock_out";
  camera: CameraState;
  /** Live camera preview. Stories leave it empty and get a dark placeholder. */
  preview?: ReactNode;
}

const actionText = { clock_in: "เข้างาน", clock_out: "ออกงาน" } as const;

export function ScanScreen({ nextAction, camera, preview }: ScanScreenProps) {
  const blocked = camera === "permission_denied" || camera === "unavailable" || camera === "unsupported";

  return (
    <div className="flex min-h-full flex-col bg-neutral text-neutral-content">
      <TopBar title={nextAction === "clock_in" ? "สแกนเพื่อเข้างาน" : "สแกนเพื่อออกงาน"} tone="dark" />

      <main className="flex flex-1 flex-col gap-5 px-5 pb-6">
        <p className="text-center text-[15px] text-neutral-content/80">
          {blocked ? "ใช้กล้องไม่ได้" : "หันกล้องไปที่ QR บนจอคอมของสถานที่"}
        </p>

        {/* Viewfinder */}
        <div className="relative mx-auto aspect-square w-full max-w-80 overflow-hidden rounded-3xl bg-black/60">
          {preview}
          {blocked ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <CameraOffIcon className="size-12 text-neutral-content/70" />
              {camera === "permission_denied" ? (
                <>
                  <p className="font-semibold">ไม่ได้รับสิทธิ์ใช้กล้อง</p>
                  <p className="text-sm leading-relaxed text-neutral-content/80">
                    เปิดสิทธิ์กล้องให้เว็บนี้ในการตั้งค่าเบราว์เซอร์ แล้วกลับมาที่หน้านี้อีกครั้ง
                  </p>
                </>
              ) : camera === "unsupported" ? (
                <>
                  <p className="font-semibold">เบราว์เซอร์นี้อ่าน QR ไม่ได้</p>
                  <p className="text-sm leading-relaxed text-neutral-content/80">เปิดหน้านี้ด้วย Chrome แล้วลองใหม่</p>
                </>
              ) : (
                <>
                  <p className="font-semibold">ไม่พบกล้อง</p>
                  <p className="text-sm leading-relaxed text-neutral-content/80">กล้องอาจถูกแอปอื่นใช้อยู่ ปิดแอปนั้นแล้วลองใหม่</p>
                </>
              )}
            </div>
          ) : (
            <>
              {/* Corner brackets */}
              <div aria-hidden="true" className="absolute inset-10">
                {["left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl", "right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl", "bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl"].map((c) => (
                  <span key={c} className={`absolute size-10 border-white ${c}`} />
                ))}
                {camera === "scanning" && <span className="absolute inset-x-2 top-1/2 h-0.5 animate-pulse rounded-full bg-primary shadow-[0_0_12px_2px] shadow-primary" />}
              </div>
              {camera === "starting" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <span className="loading loading-spinner loading-lg" />
                  <p className="text-sm">กำลังเปิดกล้อง…</p>
                </div>
              )}
              {camera === "sending" && (
                <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50">
                  <span className="loading loading-spinner loading-lg" />
                  <p className="font-semibold">อ่าน QR ได้แล้ว กำลังลงเวลา…</p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="mx-auto flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm">
          สแกนครั้งนี้จะเป็นการ
          <span className={`badge border-0 font-semibold ${nextAction === "clock_in" ? "badge-success" : "badge-warning"}`}>{actionText[nextAction]}</span>
        </div>

        <div className="mt-auto flex flex-col gap-3">
          {blocked ? (
            <div className="rounded-2xl bg-white/10 p-4 text-sm leading-relaxed">
              <p className="flex items-center gap-2 font-semibold">
                <KeypadIcon className="size-5" />
                ยังลงเวลาได้ที่เครื่องคอมของสถานที่
              </p>
              <p className="mt-1 text-neutral-content/80">กด &quot;ไม่มีโทรศัพท์? พิมพ์รหัสพนักงาน&quot; บนจอ แล้วใส่รหัสพนักงานกับ PIN</p>
            </div>
          ) : (
            <p className="text-center text-sm leading-relaxed text-neutral-content/70">
              QR บนจอเปลี่ยนทุก 30 วินาที ถ้าสแกนไม่ติด รอ QR ใหม่แล้วลองอีกครั้ง
            </p>
          )}
          <Link href="/" className="btn h-13 border-white/20 bg-white/10 text-neutral-content hover:bg-white/20">
            ยกเลิก
          </Link>
        </div>
      </main>
    </div>
  );
}
