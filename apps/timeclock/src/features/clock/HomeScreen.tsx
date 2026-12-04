import Link from "next/link";
import { StatusBadge } from "@gig/ui";
import { ClockIcon, CupIcon, HomeIcon, PinIcon, ScanIcon } from "./icons";

export type ClockStatus = "off_duty" | "on_duty" | "on_break";

export interface HomeScreenProps {
  employee: { name: string; code: string };
  status: ClockStatus;
  /** Today's shift; null when the employee has no shift today. */
  shift: { siteName: string; start: string; end: string; earliestClockIn: string } | null;
  /** Required when status is on_duty or on_break. */
  clockIn?: { at: string; siteName: string; elapsed: string };
  /** Required when status is on_break. */
  currentBreak?: { startedAt: string; elapsed: string };
  totals: { week: string; month: string };
  onStartBreak?: () => void;
  onEndBreak?: () => void;
}

const LEADING_VOWELS = /^[เแโใไ]/;

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.replace(LEADING_VOWELS, "").charAt(0))
    .join("");
}

export function HomeScreen({
  employee,
  status,
  shift,
  clockIn,
  currentBreak,
  totals,
  onStartBreak,
  onEndBreak,
}: HomeScreenProps) {
  const working = status !== "off_duty";

  return (
    <div className="flex min-h-full flex-col bg-base-200 text-base-content">
      <header className="flex items-center gap-3 px-5 pb-4 pt-6">
        <div className="avatar avatar-placeholder">
          <div className="w-11 rounded-full bg-secondary text-secondary-content">
            <span className="font-semibold">{initials(employee.name)}</span>
          </div>
        </div>
        <div className="flex flex-col">
          <span className="text-[17px] font-semibold">{employee.name}</span>
          <span className="text-sm text-muted">รหัสพนักงาน {employee.code}</span>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-4 px-5">
        <section className="card border border-base-300 bg-base-100">
          <div className="card-body gap-3.5 p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">สถานะตอนนี้</span>
              {status === "off_duty" && <StatusBadge>นอกเวลางาน</StatusBadge>}
              {status === "on_duty" && (
                <StatusBadge tone="success" dot>
                  ทำงานอยู่
                </StatusBadge>
              )}
              {status === "on_break" && <StatusBadge tone="warning">พักเบรก</StatusBadge>}
            </div>

            {working && clockIn ? (
              <>
                <div className="flex flex-col">
                  <span className="text-sm text-muted">ทำงานมาแล้ว</span>
                  <span className="text-[44px] font-bold leading-tight tabular-nums">{clockIn.elapsed}</span>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-base-300 pt-3">
                  <div className="flex flex-col">
                    <span className="text-sm text-muted">เข้างาน</span>
                    <span className="font-semibold">
                      {clockIn.at} · {clockIn.siteName}
                    </span>
                  </div>
                  {shift && (
                    <div className="flex flex-col">
                      <span className="text-sm text-muted">เลิกกะ</span>
                      <span className="font-semibold">{shift.end}</span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-[28px] font-bold leading-tight">ยังไม่ได้เข้างาน</div>
                <div className="flex flex-col gap-1.5 border-t border-base-300 pt-3">
                  <span className="text-sm text-muted">กะวันนี้</span>
                  {shift ? (
                    <>
                      <span className="font-semibold">
                        {shift.siteName} · {shift.start} – {shift.end}
                      </span>
                      <span className="text-sm text-muted">เข้างานได้ตั้งแต่ {shift.earliestClockIn}</span>
                    </>
                  ) : (
                    <span className="font-semibold">วันนี้ไม่มีกะ ลงเวลาได้ในเวลาทำการของสถานที่</span>
                  )}
                </div>
              </>
            )}
          </div>
        </section>

        {status === "on_break" && currentBreak ? (
          <section className="card border border-warning-content/20 bg-warning text-warning-content">
            <div className="card-body flex-row items-center justify-between gap-3 p-4">
              <div className="flex flex-col">
                <span className="font-semibold tabular-nums">พักมาแล้ว {currentBreak.elapsed}</span>
                <span className="text-sm">เริ่มพัก {currentBreak.startedAt} ไม่นับเป็นชั่วโมงทำงาน</span>
              </div>
              <button type="button" className="btn btn-neutral" onClick={onEndBreak}>
                กลับจากเบรก
              </button>
            </div>
          </section>
        ) : (
          <Link href="/scan" className="btn btn-primary h-30 flex-col gap-2.5 rounded-box text-xl">
            <ScanIcon className="size-9" />
            {working ? "สแกนเพื่อออกงาน" : "สแกนเพื่อลงเวลา"}
          </Link>
        )}

        <div className={working ? "grid grid-cols-2 gap-3" : "grid grid-cols-1"}>
          {status === "on_duty" && (
            <button type="button" className="btn h-13 border-base-300 bg-base-100 font-medium" onClick={onStartBreak}>
              <CupIcon className="size-5" />
              พักเบรก
            </button>
          )}
          {status !== "on_break" && (
            <Link href="/offsite" className="btn h-13 border-base-300 bg-base-100 font-medium">
              <PinIcon className="size-5" />
              {working ? "นอกสถานที่" : "ลงเวลานอกสถานที่"}
            </Link>
          )}
        </div>

        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-base-300 bg-base-100 px-4 py-3.5">
            <div className="text-sm text-muted">สัปดาห์นี้</div>
            <div className="text-[22px] font-bold">{totals.week}</div>
          </div>
          <div className="rounded-2xl border border-base-300 bg-base-100 px-4 py-3.5">
            <div className="text-sm text-muted">เดือนนี้</div>
            <div className="text-[22px] font-bold">{totals.month}</div>
          </div>
        </section>
      </main>

      <nav aria-label="เมนูหลัก" className="mt-4 grid grid-cols-2 border-t border-base-300 bg-base-100 px-5 pb-5 pt-2">
        <Link href="/" aria-current="page" className="flex h-13 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-primary">
          <HomeIcon className="size-5.5" />
          หน้าหลัก
        </Link>
        <Link href="/history" className="flex h-13 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted">
          <ClockIcon className="size-5.5" />
          ประวัติ
        </Link>
      </nav>
    </div>
  );
}
