import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { DesktopFrame } from "../../storybook/frames";
import { StationRegisterScreen } from "./StationRegisterScreen";

const meta = {
  title: "Timeclock/Station/Register",
  component: StationRegisterScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: { onSubmit: fn() },
} satisfies Meta<typeof StationRegisterScreen>;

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

/** เครื่องนี้ไม่มีเน็ต */
export const NetworkError: Story = { args: { defaultCode: "K7QF2M9X", error: "network" } };

/** ลงทะเบียนสำเร็จ */
export const Success: Story = { args: { status: "success", siteName: "สาขาสยาม" } };
