import { thaiDate } from "../dashboard/thaiDate";
import { rateFor, type SiteRate } from "./types";

/**
 * The hourly rate a hiring form will lock in, read from Master (R1-Q1, R3-Q3, R16-Q3).
 * The rate is the one in effect on the day the site manager approves; a rate set ahead is mentioned.
 */
export function RateNote({ rates, siteId, positionId, today, error }: {
  rates: SiteRate[];
  siteId: string;
  positionId: string;
  today: string;
  /** Shown when the form was sent without a rate set. */
  error?: string;
}) {
  if (!siteId || !positionId) {
    return <p className="rounded-field bg-base-200 px-3 py-2 text-sm">ค่าแรง <span className="text-muted">เลือกสาขาและตำแหน่งก่อน</span></p>;
  }
  const { current, next } = rateFor(rates, siteId, positionId, today);
  if (!current) {
    return (
      <p role={error ? "alert" : undefined} className={`rounded-field px-3 py-2 text-sm ${error ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-950"}`}>
        ยังไม่ได้ตั้งค่าแรงของสาขาและตำแหน่งนี้
        <span className="block text-xs">{error || "ส่งให้ผู้บริหารไม่ได้จนกว่าแอดมินจะตั้งค่าแรงในเมนูผู้ใช้และข้อมูล Master"}</span>
      </p>
    );
  }
  return (
    <p className="rounded-field bg-base-200 px-3 py-2 text-sm">
      ค่าแรง <span className="font-semibold tabular-nums">{current.rate}</span> บาท/ชม.
      <span className="block text-xs text-muted">ล็อกอัตราที่มีผลในวันที่ผู้บริหารอนุมัติ ตลอดช่วงจ้าง (R3-Q3)</span>
      {next && (
        <span className="mt-1 block text-xs text-blue-800">
          แอดมินตั้งไว้ {next.rate} บาท/ชม. ตั้งแต่ {thaiDate(next.from)} ถ้าอนุมัติตั้งแต่วันนั้นจะได้อัตราใหม่
        </span>
      )}
    </p>
  );
}
