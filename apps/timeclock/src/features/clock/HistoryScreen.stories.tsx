import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { MobileFrame } from "../../storybook/frames";
import { HistoryScreen } from "./HistoryScreen";
import { HISTORY_DAYS, HISTORY_MONTHS } from "../demo/sample";

const days = HISTORY_DAYS;

const meta = {
  title: "Timeclock/Mobile/History",
  component: HistoryScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <MobileFrame><Story /></MobileFrame>],
  args: {
    months: HISTORY_MONTHS,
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
