const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const SHORT_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

/** "2026-12-02" → local Date at midnight, for react-day-picker. */
export const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Calendar heading: full Thai month and Buddhist year, e.g. "ธันวาคม 2569". */
export const thaiCaption = (m: Date) => `${MONTHS[m.getMonth()]} ${m.getFullYear() + 543}`;

/** Month dropdown option, e.g. "ธันวาคม". */
export const thaiMonthName = (m: Date) => MONTHS[m.getMonth()];

/** Year dropdown option in the Buddhist year, e.g. "2569". */
export const thaiYear = (y: Date) => String(y.getFullYear() + 543);

/** "2026-12-02" → "อังคาร 2 ธ.ค. 2569" (Buddhist year). */
export function thaiWeekdayDate(iso: string) {
  const d = toDate(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`;
}

/** "2003-05-14" → "14 พฤษภาคม 2546" (Buddhist year), for dates where the weekday does not matter. */
export function thaiLongDate(iso: string) {
  const d = toDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`;
}
