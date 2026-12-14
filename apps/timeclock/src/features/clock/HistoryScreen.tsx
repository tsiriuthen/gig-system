import { StatusBadge, type StatusTone } from "@gig/ui";
import { BottomNav } from "./MobileChrome";

export type EntryStatus = "open" | "normal" | "pending_approval" | "rejected" | "auto_closed" | "edited";

export interface HistoryDay {
  id: string;
  /** e.g. "พฤ. 4 ธ.ค." */
  date: string;
  status: EntryStatus;
  /** One segment per site worked that day. */
  segments: { siteName: string; in: string; out: string | null; late?: boolean; offsite?: boolean }[];
  breakMinutes?: number;
  /** Hours counted, e.g. "7.9 ชม."; omit while still open. */
  hours?: string;
  /** Rejection reason or what happens next, shown under the row. */
  note?: string;
}

export interface HistoryScreenProps {
  months: { value: string; label: string }[];
  month: string;
  totals: { week: string; month: string };
  days: HistoryDay[];
  loading?: boolean;
  onMonthChange?: (month: string) => void;
}

const statusBadge: Record<EntryStatus, { tone: StatusTone; label: string; dot?: boolean }> = {
  open: { tone: "success", label: "กำลังทำงาน", dot: true },
  normal: { tone: "neutral", label: "ปกติ" },
  pending_approval: { tone: "info", label: "รออนุมัติ" },
  rejected: { tone: "error", label: "ไม่อนุมัติ" },
  auto_closed: { tone: "warning", label: "ระบบปิดให้" },
  edited: { tone: "neutral", label: "แก้ไขโดยผู้บริหาร" },
};

function placeLabel(day: HistoryDay) {
  // Clocking in twice at one site is still one place.
  const places = new Set(day.segments.map((x) => x.siteName)).size;
  if (places > 1) return `${places} สถานที่`;
  const s = day.segments[0];
  return s?.offsite ? `นอกสถานที่ · ${s.siteName}` : s?.siteName ?? "";
}

export function HistoryScreen({ months, month, totals, days, loading = false, onMonthChange }: HistoryScreenProps) {
  return (
    <div className="flex min-h-full flex-col bg-base-200 text-base-content">
      <header className="flex items-center justify-between gap-3 px-5 pb-4 pt-6">
        <h1 className="text-[22px] font-bold">ประวัติ</h1>
        <label className="sr-only" htmlFor="month">
          เลือกเดือน
        </label>
        <select id="month" className="select select-sm h-10 w-auto rounded-full text-sm font-medium" value={month} onChange={(e) => onMonthChange?.(e.target.value)}>
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </header>

      <main className="flex flex-1 flex-col gap-4 px-5">
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-base-300 bg-base-100 px-4 py-3.5">
            <div className="text-sm text-muted">สัปดาห์นี้</div>
            <div className="text-[22px] font-bold">{totals.week}</div>
          </div>
          <div className="rounded-2xl border border-base-300 bg-base-100 px-4 py-3.5">
            <div className="text-sm text-muted">เดือนนี้ (อนุมัติแล้ว)</div>
            <div className="text-[22px] font-bold">{totals.month}</div>
          </div>
        </section>

        {loading ? (
          <ul aria-busy="true" aria-label="กำลังโหลด" className="flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <li key={i} className="skeleton h-24 rounded-2xl" />
            ))}
          </ul>
        ) : days.length === 0 ? (
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-base-300 px-6 py-12 text-center">
            <p className="font-semibold">ยังไม่มีการลงเวลาในเดือนนี้</p>
            <p className="text-sm text-muted">รายการจะขึ้นที่นี่หลังจากสแกนเข้างานครั้งแรก</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {days.map((day) => {
              const badge = statusBadge[day.status];
              const struck = day.status === "rejected";
              return (
                <li key={day.id} className="rounded-2xl border border-base-300 bg-base-100 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-semibold">
                      {day.date} · {placeLabel(day)}
                    </span>
                    <StatusBadge tone={badge.tone} dot={badge.dot}>
                      {badge.label}
                    </StatusBadge>
                  </div>
                  <ul className={`mt-2 flex flex-col gap-0.5 text-sm tabular-nums ${struck ? "text-muted line-through" : ""}`}>
                    {day.segments.map((s, i) => (
                      <li key={i}>
                        {day.segments.length > 1 && <span className="text-muted">{s.siteName} </span>}
                        {s.in}
                        {s.late && <span className="font-semibold text-amber-700"> (สาย)</span>} – {s.out ?? (day.status === "auto_closed" ? "ไม่ได้ออกงาน" : "ยังไม่ออก")}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-sm text-muted">
                    {[day.breakMinutes ? `พัก ${day.breakMinutes} นาที` : null, day.hours ? `รวม ${day.hours}${day.status === "pending_approval" ? " (ยังไม่นับ)" : day.status === "rejected" ? " (ไม่นับ)" : ""}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {day.note && (
                    <p className={`mt-2 rounded-lg px-3 py-2 text-sm ${day.status === "rejected" ? "bg-error text-error-content" : "bg-base-200 text-muted"}`}>{day.note}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <p className="pb-2 text-center text-xs text-muted">แก้ไขรายการเองไม่ได้ ถ้าเวลาไม่ถูกต้องให้แจ้งหัวหน้างาน</p>
      </main>

      <BottomNav current="history" />
    </div>
  );
}
