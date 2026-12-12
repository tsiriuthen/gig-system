import { EMPLOYEE_STATUS, TYPE_LABEL, statusOf, type Employee } from "./types";

/** Status, plus a pending request and a missing PIN (employees.md, สถานะ). */
export function StatusBadges({ employee: e, today, withType = false }: { employee: Employee; today: string; withType?: boolean }) {
  const s = EMPLOYEE_STATUS[statusOf(e, today)];
  const status = statusOf(e, today);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className={`badge ${s.tone} border-0 font-semibold`}>{s.label}</span>
      {withType && <span className="badge badge-ghost">{TYPE_LABEL[e.type]}</span>}
      {e.request && <span className="badge border-0 bg-violet-100 font-semibold text-violet-900">รออนุมัติ{e.request.kind === "extend" ? "ขยายช่วง" : "จ้างซ้ำ"}</span>}
      {!e.pinSet && status !== "terminated" && <span className="badge border-0 bg-amber-100 text-amber-900">ยังไม่ตั้ง PIN</span>}
    </span>
  );
}
