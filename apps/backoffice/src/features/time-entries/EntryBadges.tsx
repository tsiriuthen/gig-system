import { ENTRY_STATUS, lateBy, type TimeEntry } from "./types";

const Chip = ({ tone, children }: { tone: string; children: React.ReactNode }) => (
  <span className={`badge badge-sm border-0 whitespace-nowrap ${tone}`}>{children}</span>
);

/** Status first, then the flags that explain it (time-entries.md). */
export function EntryBadges({ entry: e, threshold }: { entry: TimeEntry; threshold: number }) {
  const late = lateBy(e, threshold);
  const label =
    e.pending?.kind === "noShift" ? "รออนุมัติ · ไม่มีกะ"
      : e.pending?.kind === "offsite" ? "รออนุมัตินอกสถานที่"
        : e.status === "normal" && e.employeeType === "temp" ? "รอปรับเวลา"
          : ENTRY_STATUS[e.status].label;
  return (
    <span className="flex flex-wrap gap-1">
      <Chip tone={ENTRY_STATUS[e.status].tone}>{label}</Chip>
      {e.siteSwitch && e.status !== "edited" && <Chip tone="bg-red-100 text-red-900">ย้ายสาขาโดยไม่ออกงาน</Chip>}
      {late > 0 && <Chip tone="bg-orange-100 text-orange-900">สาย {late} นาที</Chip>}
      {!e.shift && e.pending?.kind !== "noShift" && <Chip tone="bg-stone-100 text-stone-700">ไม่มีกะ</Chip>}
    </span>
  );
}
