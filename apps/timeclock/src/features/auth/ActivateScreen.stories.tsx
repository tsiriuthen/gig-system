import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { MobileFrame } from "../../storybook/frames";
import { ActivateScreen } from "./ActivateScreen";

const meta = {
  title: "Timeclock/Mobile/Activate",
  component: ActivateScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <MobileFrame><Story /></MobileFrame>],
  args: {
    status: "ready",
    employee: { name: "สมชาย ใจดี", maskedPhone: "081-xxx-5678" },
    onSubmit: fn(),
  },
  argTypes: {
    status: { control: "inline-radio", options: ["ready", "success", "expired", "used", "invalid"] },
  },
} satisfies Meta<typeof ActivateScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** เปิดลิงก์ครั้งแรก ยังไม่ได้กรอก */
export const Ready: Story = {};

/** กรอกถูกต้องครบ: ปุ่มตั้ง PIN กดได้ */
export const ValidPin: Story = {
  args: { defaultPin: "482913", defaultConfirm: "482913" },
};

/** PIN เดาง่าย: ตัวเลขซ้ำหรือเรียงกัน */
export const WeakPin: Story = {
  args: { defaultPin: "123456" },
};

/** PIN สองช่องไม่ตรงกัน */
export const Mismatch: Story = {
  args: { defaultPin: "482913", defaultConfirm: "482931" },
};

/** กำลังบันทึก */
export const Submitting: Story = {
  args: { defaultPin: "482913", defaultConfirm: "482913", submitting: true },
};

/** บันทึกไม่ได้เพราะเน็ต */
export const NetworkError: Story = {
  args: { defaultPin: "482913", defaultConfirm: "482913", networkError: true },
};

/** API ไม่รับ PIN นี้ (ตรวจซ้ำที่ API เผื่อหน้าเว็บตรวจไม่ครบ) */
export const PinRejected: Story = {
  args: { defaultPin: "482913", defaultConfirm: "482913", pinError: "PIN ง่ายเกินไป ห้ามใช้ตัวเลขซ้ำกันทั้งหมดหรือเรียงกัน" },
};

/** ตั้ง PIN สำเร็จ และเข้าสู่ระบบให้แล้ว */
export const Success: Story = {
  args: { status: "success" },
};

/** ลิงก์เกิน 72 ชั่วโมง */
export const LinkExpired: Story = {
  args: { status: "expired" },
};

/** ลิงก์ถูกใช้ไปแล้ว */
export const LinkUsed: Story = {
  args: { status: "used" },
};

/** ไม่มีลิงก์นี้ หรือ HR ส่งลิงก์ใหม่มาแทนแล้ว */
export const LinkInvalid: Story = {
  args: { status: "invalid" },
};
