import type { PendingTask, PresenceStatus } from "./DashboardScreen";
import type { TodayEntry } from "./TodayTable";


/** 100 people across three sites. */
const BUSY_COUNTS: Partial<Record<PresenceStatus, number>> = {
  working: 58, late: 9, on_break: 8, offsite_pending: 3, clocked_out: 10, on_leave: 4, not_arrived: 8,
};

export const HR_TASKS: PendingTask[] = [
  { key: "screen", count: 4, nav: "applicants" },
  { key: "offsite", count: 1, nav: "offsite" },
  { key: "auto", count: 2, nav: "time-entries" },
];

export const MANAGER_TASKS: PendingTask[] = [
  { key: "approve", count: 2, nav: "applicants" },
  { key: "offsite", count: 1, nav: "offsite" },
  { key: "payroll", count: 1, nav: "payroll" },
];

const t = ({ name, ...rest }: Omit<TodayEntry, "firstName" | "lastName"> & { name: string }): TodayEntry => {
  const [firstName, lastName] = name.split(" ");
  return { ...rest, firstName, lastName };
};

/**
 * A small morning at สาขาสยาม and สาขาอารีย์, 10:42, as the time entries show it.
 * EMP-0015 has not clocked in: pass through `withLeaves` to see her sick leave from the employee data.
 */
export const SMALL_ENTRIES: TodayEntry[] = [
  t({ id: "1", code: "EMP-0142", name: "สมชาย ใจดี", siteName: "สาขาสยาม", shift: "09:00–18:00", clockIn: "08:52", status: "working" }),
  t({ id: "2", code: "EMP-0157", name: "มาลี สายทอง", siteName: "สาขาสยาม", shift: "09:00–18:00", clockIn: "09:14", status: "late" }),
  t({ id: "3", code: "EMP-0163", name: "ธนพล รุ่งเรือง", siteName: "สาขาสยาม", shift: "10:00–19:00", status: "not_arrived" }),
  t({ id: "4", code: "EMP-0171", name: "อรุณี แสงจันทร์", siteName: "สาขาสยาม", shift: "09:00–18:00", clockIn: "08:57", status: "on_break" }),
  t({ id: "5", code: "EMP-0176", name: "ปิยะ วงศ์ทอง", siteName: "สาขาอารีย์", shift: "06:00–10:00", clockIn: "05:55", clockOut: "10:02", status: "clocked_out" }),
  t({ id: "6", code: "EMP-0180", name: "กมล ศรีวัฒน์", siteName: "สาขาอารีย์", shift: "09:00–18:00", clockIn: "09:05", status: "offsite_pending" }),
  t({ id: "7", code: "EMP-0184", name: "ณัฐวุฒิ พึ่งบุญ", siteName: "สาขาอารีย์", shift: "10:00–19:00", clockIn: "10:21", status: "late" }),
  t({ id: "8", code: "EMP-0190", name: "สุดา บุญมี", siteName: "สาขาอารีย์", shift: "10:00–19:00", clockIn: "09:48", status: "working" }),
  t({ id: "9", code: "EMP-0015", name: "สุนันทา มีชัย", siteName: "สาขาสยาม", shift: "09:00–18:00", status: "not_arrived" }),
];

/** สาขาสยาม only: the same morning seen by its manager. */
export const SIAM_ENTRIES = SMALL_ENTRIES.filter((e) => e.siteName === "สาขาสยาม");

const firsts = ["สมชาย", "มาลี", "ธนพล", "ศิริพร", "อนุชา", "พิมพ์ชนก", "กิตติ", "วนิดา", "ณัฐวุฒิ", "ปวีณา", "สุรเชษฐ์", "จิราพร", "เอกชัย", "อรุณี", "ปิยะ", "กมล", "สุดา", "วีรภัทร", "ชลธิชา", "ภานุ"];
const lasts = ["ใจดี", "สายทอง", "รุ่งเรือง", "ทองคำ", "แก้วใส", "ดวงดี", "ชัยมงคล", "ศรีสวัสดิ์", "พึ่งบุญ", "มีชัย", "บุญมา", "นาคสุข", "สมบูรณ์"];
const sites = ["สาขาสยาม", "สาขาอารีย์", "สาขาทองหล่อ"];
const shiftsBusy = ["06:00–15:00", "08:00–17:00", "09:00–18:00", "10:00–19:00", "10:30–19:30"];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** 100 people across three sites. */
export const BUSY_ENTRIES: TodayEntry[] = (Object.entries(BUSY_COUNTS) as [PresenceStatus, number][])
  .flatMap(([status, n]) => Array.from({ length: n }, () => status))
  .map((status, i) => {
    const shift = status === "clocked_out" ? "06:00–15:00" : shiftsBusy[1 + (i % 3)];
    const start = Number(shift.slice(0, 2)) * 60 + Number(shift.slice(3, 5));
    const offset = status === "late" ? 6 + ((i * 7) % 33) : -((i * 11) % 25);
    return {
      id: `e${i}`,
      code: `EMP-${String(300 + i).padStart(4, "0")}`,
      firstName: firsts[i % firsts.length],
      lastName: lasts[(i * 3) % lasts.length],
      siteName: sites[i % sites.length],
      shift,
      clockIn: status === "not_arrived" || status === "on_leave" ? undefined : hhmm(start + offset),
      clockOut: status === "clocked_out" ? hhmm(start + 9 * 60 - (i % 5)) : undefined,
      status,
      leave: status === "on_leave" ? (["sick", "personal", "vacation"] as const)[i % 3] : undefined,
    };
  });

/** Yesterday at the same two sites: the day is over, so everyone either clocked out, was closed by the system, or was absent. */
export const YESTERDAY_ENTRIES: TodayEntry[] = [
  t({ id: "y1", code: "EMP-0142", name: "สมชาย ใจดี", siteName: "สาขาสยาม", shift: "09:00–18:00", clockIn: "08:55", clockOut: "18:04", status: "clocked_out" }),
  t({ id: "y2", code: "EMP-0157", name: "มาลี สายทอง", siteName: "สาขาสยาม", shift: "09:00–18:00", clockIn: "09:22", clockOut: "18:10", status: "clocked_out" }),
  t({ id: "y3", code: "EMP-0163", name: "ธนพล รุ่งเรือง", siteName: "สาขาสยาม", shift: "10:00–19:00", status: "not_arrived" }),
  t({ id: "y4", code: "EMP-0171", name: "อรุณี แสงจันทร์", siteName: "สาขาสยาม", shift: "09:00–18:00", clockIn: "08:49", clockOut: "23:59", status: "auto_closed" }),
  t({ id: "y5", code: "EMP-0176", name: "ปิยะ วงศ์ทอง", siteName: "สาขาอารีย์", shift: "06:00–10:00", clockIn: "06:03", clockOut: "10:01", status: "clocked_out" }),
  t({ id: "y6", code: "EMP-0180", name: "กมล ศรีวัฒน์", siteName: "สาขาอารีย์", shift: "09:00–18:00", clockIn: "09:00", clockOut: "17:55", status: "offsite_pending" }),
  t({ id: "y7", code: "EMP-0184", name: "ณัฐวุฒิ พึ่งบุญ", siteName: "สาขาอารีย์", shift: "10:00–19:00", clockIn: "10:05", clockOut: "19:02", status: "clocked_out" }),
  t({ id: "y8", code: "EMP-0190", name: "สุดา บุญมี", siteName: "สาขาอารีย์", shift: "10:00–19:00", clockIn: "09:51", clockOut: "19:00", status: "clocked_out" }),
  t({ id: "y9", code: "EMP-0015", name: "สุนันทา มีชัย", siteName: "สาขาสยาม", shift: "09:00–18:00", status: "not_arrived" }),
];
