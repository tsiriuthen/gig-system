import Link from "next/link";
import type { ReactNode } from "react";
import { AlertIcon, CheckIcon, SwitchIcon } from "./icons";

export type ScanResult =
  | {
      kind: "success";
      action: "clock_in" | "clock_out";
      time: string;
      date: string;
      siteName: string;
      shift?: string;
      /** Minutes late, for a clock-in after the late threshold. */
      lateMinutes?: number;
      /** Hours worked in this entry, shown on clock-out. */
      worked?: string;
      /** A permanent employee's day off: recorded, waiting for a manager to approve (R7-Q3). */
      noShift?: boolean;
    }
  /** Scanned at site B while still clocked in at site A: A was closed, B opened. */
  | { kind: "site_switch"; time: string; date: string; siteName: string; closedSiteName: string; closedWorked: string }
  /** Same scan again within a minute: nothing changed, show what was recorded. */
  | { kind: "duplicate"; action: "clock_in" | "clock_out"; time: string; siteName: string }
  | { kind: "qr_expired" }
  /** Outside the shift or the site's opening hours. */
  /** No shift today. Early and late scans are accepted, so there is no "opens at" time. */
  | { kind: "outside_hours" }
  /** QR came from a station HR has revoked. */
  | { kind: "station_revoked" }
  | { kind: "network" }
  /** Anything else the server refused, with its message. */
  | { kind: "refused"; detail: string };

export interface ScanResultScreenProps {
  result: ScanResult;
  /** Seconds before going back home on success; omit to stay. */
  autoReturnSeconds?: number;
}

const actionText = { clock_in: "เข้างาน", clock_out: "ออกงาน" } as const;

export function ScanResultScreen({ result, autoReturnSeconds }: ScanResultScreenProps) {
  const ok = result.kind === "success" || result.kind === "site_switch" || result.kind === "duplicate";

  return (
    <div className={`flex min-h-full flex-col text-base-content ${ok ? "bg-success" : "bg-base-200"}`}>
      <main className="flex flex-1 flex-col items-center px-6 pt-20 text-center" role={ok ? "status" : "alert"}>
        <Body result={result} />
      </main>

      <footer className="flex flex-col gap-3 px-5 pb-8 pt-4">
        {!ok && result.kind !== "station_revoked" && (
          <Link href="/scan" className="btn btn-primary h-14 text-lg">
            สแกนอีกครั้ง
          </Link>
        )}
        <Link href="/" className={`btn h-14 text-lg ${ok ? "btn-neutral" : "border-base-300 bg-base-100"}`}>
          กลับหน้าหลัก
        </Link>
        {ok && autoReturnSeconds != null && (
          <p className="text-center text-sm text-success-content/80">กลับหน้าหลักอัตโนมัติใน {autoReturnSeconds} วินาที</p>
        )}
      </footer>
    </div>
  );
}

function Badge({ tone, children }: { tone: "ok" | "fail" | "info"; children: ReactNode }) {
  const cls = { ok: "bg-success-content text-success", fail: "bg-error text-error-content", info: "bg-warning text-warning-content" }[tone];
  return <div className={`mb-6 flex size-24 items-center justify-center rounded-full ${cls}`}>{children}</div>;
}

function Detail({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-8 w-full divide-y divide-success-content/15 rounded-2xl bg-base-100/70 px-5 text-left">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-3">
          <dt className="text-muted">{k}</dt>
          <dd className="text-right font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Body({ result }: { result: ScanResult }) {
  switch (result.kind) {
    case "success":
      return (
        <>
          <Badge tone="ok">
            <CheckIcon className="size-14" strokeWidth={2.4} />
          </Badge>
          <h1 className="text-3xl font-bold text-success-content">{actionText[result.action]}แล้ว</h1>
          <p className="mt-1 text-[64px] font-bold leading-none tabular-nums text-success-content">{result.time}</p>
          <p className="mt-2 text-success-content/80">{result.date}</p>
          {result.lateMinutes != null && result.lateMinutes > 0 && (
            <p className="mt-4 rounded-full bg-warning px-4 py-1.5 text-sm font-semibold text-warning-content">สาย {result.lateMinutes} นาที</p>
          )}
          {result.noShift && (
            <p className="mt-4 rounded-2xl bg-warning px-4 py-2 text-sm font-semibold text-warning-content">วันนี้ไม่มีกะ รายการนี้รอผู้บริหารสาขาหรือ HR อนุมัติ</p>
          )}
          <Detail
            rows={[
              ["สถานที่", result.siteName],
              ...(result.shift ? ([["กะ", result.shift]] as [string, string][]) : []),
              ...(result.worked ? ([["ทำงานรอบนี้", result.worked]] as [string, string][]) : []),
            ]}
          />
        </>
      );
    case "site_switch":
      return (
        <>
          <Badge tone="ok">
            <SwitchIcon className="size-13" strokeWidth={2.2} />
          </Badge>
          <h1 className="text-3xl font-bold text-success-content">เข้างานที่{result.siteName}แล้ว</h1>
          <p className="mt-1 text-[64px] font-bold leading-none tabular-nums text-success-content">{result.time}</p>
          <p className="mt-2 text-success-content/80">{result.date}</p>
          <div className="mt-6 w-full rounded-2xl bg-warning p-4 text-left text-sm leading-relaxed text-warning-content">
            <p className="font-semibold">ปิดรายการที่{result.closedSiteName}ให้แล้ว</p>
            <p>คุณยังไม่ได้ออกงานที่{result.closedSiteName} ระบบใช้เวลา {result.time} เป็นเวลาออก (ทำงาน {result.closedWorked}) และแจ้งผู้บริหารให้ตรวจสอบ</p>
          </div>
        </>
      );
    case "duplicate":
      return (
        <>
          <Badge tone="ok">
            <CheckIcon className="size-14" strokeWidth={2.4} />
          </Badge>
          <h1 className="text-3xl font-bold text-success-content">ลงเวลาไว้แล้ว</h1>
          <p className="mt-3 text-lg text-success-content">
            {actionText[result.action]} {result.time} ที่{result.siteName}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-success-content/80">
            เพิ่งสแกนไปเมื่อไม่ถึง 1 นาทีที่แล้ว ระบบจึงไม่เปลี่ยนสถานะ ถ้าต้องการ{result.action === "clock_in" ? "ออกงาน" : "เข้างานใหม่"} สแกนอีกครั้งหลังจากนี้
          </p>
        </>
      );
    case "qr_expired":
      return (
        <Failure title="QR หมดอายุ" text="QR บนจอเปลี่ยนทุก 30 วินาที รอ QR ใหม่บนจอแล้วสแกนอีกครั้ง" />
      );
    case "outside_hours":
      return (
        <Failure
          title="อยู่นอกช่วงเวลาทำงาน"
          text="วันนี้ไม่อยู่ในกะของคุณ ถ้าคิดว่าไม่ถูกต้อง ติดต่อหัวหน้างาน"
        />
      );
    case "station_revoked":
      return (
        <Failure title="เครื่องลงเวลานี้ถูกยกเลิก" text="QR นี้มาจากเครื่องที่ HR ยกเลิกไปแล้ว แจ้งหัวหน้างานที่สถานที่ หรือใช้เครื่องลงเวลาเครื่องอื่น" />
      );
    case "network":
      return (
        <Failure title="ลงเวลาไม่สำเร็จ" text="มือถือเชื่อมต่ออินเทอร์เน็ตไม่ได้ ลองอีกครั้ง หรือพิมพ์รหัสพนักงานที่เครื่องคอมของสถานที่แทน" />
      );
    case "refused":
      return <Failure title="ลงเวลาไม่สำเร็จ" text={result.detail} />;
  }
}

function Failure({ title, text }: { title: string; text: string }) {
  return (
    <>
      <Badge tone="fail">
        <AlertIcon className="size-14" strokeWidth={2} />
      </Badge>
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-3 max-w-80 text-[17px] leading-relaxed text-muted">{text}</p>
    </>
  );
}
