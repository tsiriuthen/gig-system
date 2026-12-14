import type { HistoryDay } from "../clock/HistoryScreen";
import type { StationFeedItem } from "../station/StationScreen";

// Sample data shared by the stories and the demo pages until the API is wired up.

export const EMPLOYEE = { name: "สมชาย ใจดี", code: "EMP-0142", maskedPhone: "081-xxx-5678" };

export const SHIFT = { siteName: "สาขาสยาม", start: "09:00", end: "18:00", earliestClockIn: "08:30" };

/** Minutes after the shift start that count as late (R2-Q4). */
export const LATE_AFTER = 15;

export const TOTALS = { week: "32.5 ชม.", month: "41.0 ชม." };

export const SITES = [
  { id: "siam", name: "สาขาสยาม" },
  { id: "ari", name: "สาขาอารีย์" },
];

export const SAMPLE_LOCATION = { state: "located" as const, lat: 13.7462, lng: 100.5347, accuracy: 12 };

export const HISTORY_MONTHS = [
  { value: "2026-12", label: "ธันวาคม 2569" },
  { value: "2026-11", label: "พฤศจิกายน 2569" },
];

export const HISTORY_DAYS: HistoryDay[] = [
  { id: "1", date: "พฤ. 4 ธ.ค.", status: "open", segments: [{ siteName: "สาขาสยาม", in: "08:52", out: null }], breakMinutes: 18 },
  { id: "2", date: "พ. 3 ธ.ค.", status: "pending_approval", segments: [{ siteName: "สาขาสยาม", in: "09:05", out: "17:40", offsite: true }], hours: "8.1 ชม.", note: "รอทีมผู้บริหารของสาขาสยามอนุมัติ" },
  {
    id: "3",
    date: "อ. 2 ธ.ค.",
    status: "normal",
    segments: [
      { siteName: "สยาม", in: "08:55", out: "12:00" },
      { siteName: "อารีย์", in: "13:10", out: "18:02" },
    ],
    hours: "7.9 ชม.",
  },
  { id: "4", date: "จ. 1 ธ.ค.", status: "auto_closed", segments: [{ siteName: "สาขาสยาม", in: "09:12", out: null, late: true }], note: "รอผู้บริหารแก้ไขเวลาออก" },
  { id: "5", date: "ศ. 28 พ.ย.", status: "rejected", segments: [{ siteName: "สาขาอารีย์", in: "10:00", out: "15:00", offsite: true }], hours: "5.0 ชม.", note: "เหตุผล: ไม่ได้รับมอบหมายงานนอกสถานที่วันนี้" },
  { id: "6", date: "พฤ. 27 พ.ย.", status: "edited", segments: [{ siteName: "สาขาสยาม", in: "09:00", out: "18:00" }], breakMinutes: 60, hours: "8.0 ชม.", note: "ผู้บริหารแก้เวลาออกจาก 21:00 เป็น 18:00" },
];

export const STATION = { siteName: "สาขาสยาม", stationName: "เครื่องหน้าร้าน" };

export const STATION_FEED: StationFeedItem[] = [
  { id: "1", name: "สมชาย ใจดี", action: "clock_in", time: "08:52" },
  { id: "2", name: "มาลี แสงทอง", action: "clock_in", time: "08:47" },
  { id: "3", name: "วิทยา ศรีสุข", action: "clock_in", time: "08:45", method: "code" },
  { id: "4", name: "อรุณี พรหมมา", action: "break_start", time: "08:40" },
  { id: "5", name: "ธนพล วงศ์ใหญ่", action: "clock_out", time: "08:31" },
  { id: "6", name: "กมลา ทองดี", action: "clock_in", time: "08:29" },
];

/** People who can use the station keypad, by the last 4 digits of their employee code. */
export const KEYPAD_PEOPLE: Record<string, { name: string; code: string }> = {
  "0142": { name: "สมชาย ใจดี", code: "EMP-0142" },
  "0157": { name: "มาลี แสงทอง", code: "EMP-0157" },
  "0163": { name: "วิทยา ศรีสุข", code: "EMP-0163" },
};
