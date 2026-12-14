import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { DesktopFrame } from "../../storybook/frames";
import { StationSetupScreen } from "./StationSetupScreen";

const meta = {
  title: "Timeclock/Station/Setup",
  component: StationSetupScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: { onSubmit: fn() },
} satisfies Meta<typeof StationSetupScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ยังไม่ได้กรอกรหัส */
export const Empty: Story = {};

/** กรอกรหัสครบ 8 ตัว */
export const Filled: Story = { args: { defaultCode: "K7QF2M9X" } };

/** กำลังตรวจสอบรหัส */
export const Submitting: Story = { args: { defaultCode: "K7QF2M9X", submitting: true } };

/** รหัสผิด */
export const InvalidCode: Story = { args: { defaultCode: "K7QF2M9Y", error: "invalid_code" } };

/** รหัสเกิน 24 ชั่วโมง */
export const ExpiredCode: Story = { args: { defaultCode: "K7QF2M9X", error: "expired_code" } };

/** ลองรหัสผิดหลายครั้งจากเครื่องเดียวกัน */
export const RateLimited: Story = { args: { defaultCode: "K7QF2M9X", error: "rate_limited" } };

/** เครื่องนี้ไม่มีเน็ต */
export const NetworkError: Story = { args: { defaultCode: "K7QF2M9X", error: "network" } };

/** ลงทะเบียนสำเร็จ */
export const Success: Story = { args: { status: "success", siteName: "สาขาสยาม" } };
