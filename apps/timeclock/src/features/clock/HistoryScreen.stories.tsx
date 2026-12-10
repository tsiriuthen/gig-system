import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { MobileFrame } from "../../storybook/frames";
import { HistoryScreen, type HistoryDay } from "./HistoryScreen";

const days: HistoryDay[] = [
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

const meta = {
  title: "Timeclock/Mobile/History",
  component: HistoryScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <MobileFrame><Story /></MobileFrame>],
  args: {
    months: [
      { value: "2026-12", label: "ธันวาคม 2569" },
      { value: "2026-11", label: "พฤศจิกายน 2569" },
    ],
    month: "2026-12",
    totals: { week: "32.5 ชม.", month: "41.0 ชม." },
    days,
    onMonthChange: fn(),
  },
} satisfies Meta<typeof HistoryScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ทุกสถานะ: กำลังทำงาน, รออนุมัติ, ปกติ (2 สถานที่), ระบบปิดให้, ไม่อนุมัติ, แก้ไขโดยผู้บริหาร */
export const AllStatuses: Story = {};

/** กำลังโหลด */
export const Loading: Story = { args: { loading: true } };

/** เดือนที่ยังไม่มีรายการ */
export const Empty: Story = { args: { days: [], totals: { week: "0 ชม.", month: "0 ชม." } } };
