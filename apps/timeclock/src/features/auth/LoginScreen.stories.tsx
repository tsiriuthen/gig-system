import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { MobileFrame } from "../../storybook/frames";
import { LoginScreen } from "./LoginScreen";

const meta = {
  title: "Timeclock/Mobile/Login",
  component: LoginScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <MobileFrame><Story /></MobileFrame>],
  args: { onSubmit: fn() },
} satisfies Meta<typeof LoginScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ยังไม่ได้กรอก: ปุ่มเข้าสู่ระบบยังกดไม่ได้ */
export const Empty: Story = {};

/** กรอกครบแล้ว: กดเข้าสู่ระบบได้ */
export const Filled: Story = {
  args: { defaultPhone: "0812345678", defaultPin: "482913" },
};

/** กำลังส่งข้อมูล */
export const Submitting: Story = {
  args: { defaultPhone: "0812345678", defaultPin: "482913", submitting: true },
};

/** เบอร์หรือ PIN ผิด: ไม่บอกว่าผิดที่ช่องไหน */
export const InvalidCredentials: Story = {
  args: { defaultPhone: "0812345678", error: { kind: "invalid_credentials", attemptsLeft: 4 } },
};

/** ผิดหลายครั้งแล้ว: บอกจำนวนครั้งที่เหลือก่อนถูกล็อก */
export const FewAttemptsLeft: Story = {
  args: { defaultPhone: "0812345678", error: { kind: "invalid_credentials", attemptsLeft: 2 } },
};

/** ถูกล็อก 15 นาที: ฟอร์มกรอกไม่ได้ */
export const Locked: Story = {
  args: { defaultPhone: "0812345678", error: { kind: "locked", minutesLeft: 12 } },
};

/** ลองจากเครือข่ายเดียวกันหลายครั้งเกินไปในชั่วโมงเดียว */
export const RateLimited: Story = {
  args: { defaultPhone: "0812345678", error: { kind: "rate_limited" } },
};

/** เชื่อมต่อ server ไม่ได้ */
export const NetworkError: Story = {
  args: { defaultPhone: "0812345678", defaultPin: "482913", error: { kind: "network" } },
};
