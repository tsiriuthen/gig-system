import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { HomeScreen } from "./HomeScreen";

const meta = {
  title: "Timeclock/Mobile/Home",
  component: HomeScreen,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="h-[844px] w-[390px] overflow-hidden rounded-[32px] border border-base-300 shadow-sm">
        <Story />
      </div>
    ),
  ],
  args: {
    employee: { name: "สมชาย ใจดี", code: "EMP-0142" },
    status: "off_duty",
    shift: { siteName: "สาขาสยาม", start: "09:00", end: "18:00", earliestClockIn: "08:30" },
    totals: { week: "32.5 ชม.", month: "41.0 ชม." },
    onStartBreak: fn(),
    onEndBreak: fn(),
  },
  argTypes: {
    status: { control: "inline-radio", options: ["off_duty", "on_duty", "on_break"] },
  },
} satisfies Meta<typeof HomeScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ยังไม่ได้เข้างาน มีกะวันนี้ */
export const OffDuty: Story = {};

/** วันนี้ไม่มีกะ: ลงเวลาได้ในเวลาทำการของสถานที่ */
export const NoShiftToday: Story = {
  args: { shift: null },
};

/** เข้างานแล้ว กำลังทำงาน */
export const OnDuty: Story = {
  args: {
    status: "on_duty",
    clockIn: { at: "08:52", siteName: "สาขาสยาม", elapsed: "3:12:45" },
  },
};

/** อยู่ระหว่างพักเบรก: ซ่อนปุ่มสแกน แสดงปุ่มกลับจากเบรกแทน */
export const OnBreak: Story = {
  args: {
    status: "on_break",
    clockIn: { at: "08:52", siteName: "สาขาสยาม", elapsed: "3:12:45" },
    currentBreak: { startedAt: "12:01", elapsed: "00:18:02" },
  },
};
