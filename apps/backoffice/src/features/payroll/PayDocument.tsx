import { thaiDate, thaiShortDate } from "../dashboard/thaiDate";
import { hoursLabel } from "../time-entries/types";
import { baht, monthEnd, type PayRow } from "./pay";

const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

/** "พฤศจิกายน 2569" */
export const monthLabel = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${Number(month.slice(0, 4)) + 543}`;

const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

/**
 * One person's pay document for one month (D3, R15-Q3): the worked days with adjusted times, hours, rate and wage.
 * The same layout is printed to the PDF. Before approval it is marked as a draft.
 */
export function PayDocument({ row, siteName, positionName }: { row: PayRow; siteName: string; positionName: string }) {
  const approved = row.status === "approved" && row.approval;
  return (
    <article aria-label={`เอกสารค่าแรง ${row.name} ${monthLabel(row.month)}`} className="relative space-y-4 rounded-box border border-base-300 bg-white p-6 text-sm text-base-content">
      {!approved && (
        <p className="absolute right-6 top-6 rotate-3 rounded border-2 border-amber-500 px-2 py-0.5 text-xs font-semibold text-amber-700">ร่าง ยังไม่อนุมัติ</p>
      )}
      <header>
        <p className="text-xs text-muted">เอกสารค่าแรงพนักงานชั่วคราว</p>
        <h3 className="text-lg font-semibold">{monthLabel(row.month)}</h3>
        {approved && <p className="text-xs text-muted tabular-nums">เลขที่ {row.approval!.docNo}</p>}
      </header>

      <dl className="grid grid-cols-[7rem_1fr_7rem_1fr] gap-x-3 gap-y-1">
        <dt className="text-muted">ชื่อ</dt><dd>{row.name}{row.nickname ? ` (${row.nickname})` : ""}</dd>
        <dt className="text-muted">รหัสพนักงาน</dt><dd className="tabular-nums">{row.code}</dd>
        <dt className="text-muted">สาขา</dt><dd>{siteName}</dd>
        <dt className="text-muted">ตำแหน่ง</dt><dd>{positionName}</dd>
        <dt className="text-muted">ช่วงที่คิด</dt><dd>{thaiShortDate(`${row.month}-01`)} – {thaiShortDate(row.endsOn < monthEnd(row.month) ? row.endsOn : monthEnd(row.month))}</dd>
        <dt className="text-muted">อัตรา</dt><dd>{row.rates.length ? row.rates.map((r) => `${r} บาท/ชม.`).join(", ") : "–"}</dd>
      </dl>

      {row.lines.length === 0 ? (
        <p className="rounded-box bg-base-200 px-4 py-6 text-center text-muted">ยังไม่มีรายการที่ปรับเวลาแล้ว</p>
      ) : (
        <table className="table table-sm">
          <thead>
            <tr className="border-base-300 text-muted">
              <th>วันที่</th><th>เข้า–ออก</th><th className="text-right">พัก</th><th className="text-right">ชั่วโมง</th>
              {row.rates.length > 1 && <th className="text-right">อัตรา</th>}
              <th className="text-right">ค่าแรง (บาท)</th>
            </tr>
          </thead>
          <tbody>
            {row.lines.map((l) => (
              <tr key={`${l.date} ${l.in}`} className="border-base-300">
                <td>{thaiShortDate(l.date)}</td>
                <td className="tabular-nums">{l.in}–{l.out}</td>
                <td className="text-right tabular-nums">{l.breakMinutes ? `${l.breakMinutes} นาที` : "–"}</td>
                <td className="text-right tabular-nums">{hm(l.minutes)}</td>
                {row.rates.length > 1 && <td className="text-right tabular-nums">{l.rate}</td>}
                <td className="text-right tabular-nums">{baht(l.wage)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-base-300 text-sm font-semibold text-base-content">
              <td colSpan={3}>รวม {row.lines.length} วัน</td>
              <td className="text-right tabular-nums">{hm(row.minutes)}</td>
              {row.rates.length > 1 && <td />}
              <td className="text-right tabular-nums">{baht(row.wage)}</td>
            </tr>
          </tfoot>
        </table>
      )}

      <footer className="flex flex-wrap items-end justify-between gap-3 border-t border-base-300 pt-3 text-xs text-muted">
        <p>ชั่วโมงหลังปรับเป็นเลขกลม หักพักแล้ว ({hoursLabel(row.minutes)}) ค่าแรงไม่ปัดเศษ</p>
        {approved
          ? <p>อนุมัติโดย {row.approval!.by} · {thaiDate(row.approval!.at)}</p>
          : <p>ยังไม่อนุมัติ ตัวเลขอาจเปลี่ยนถ้าปรับเวลาเพิ่ม</p>}
      </footer>
    </article>
  );
}
