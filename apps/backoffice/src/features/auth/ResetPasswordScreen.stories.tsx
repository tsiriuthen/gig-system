import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { ResetPasswordScreen } from "./ResetPasswordScreen";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Auth/ResetPassword",
  component: ResetPasswordScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: { onSubmit: fn() },
} satisfies Meta<typeof ResetPasswordScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ยังไม่กรอก: เงื่อนไขยังไม่ผ่าน */
export const Empty: Story = {};

/** ผ่านบางเงื่อนไข */
export const RulesPartlyMet: Story = { args: { defaultPassword: "gigsystem" } };

/** สองช่องไม่ตรงกัน */
export const Mismatch: Story = { args: { defaultPassword: "gigsystem2569", defaultConfirm: "gigsystem2568" } };

/** กรอกครบ ถูกต้อง */
export const Valid: Story = { args: { defaultPassword: "gigsystem2569", defaultConfirm: "gigsystem2569" } };

/** กำลังบันทึก */
export const Submitting: Story = { args: { defaultPassword: "gigsystem2569", defaultConfirm: "gigsystem2569", submitting: true } };

/** เชื่อมต่อไม่ได้ */
export const NetworkError: Story = { args: { defaultPassword: "gigsystem2569", defaultConfirm: "gigsystem2569", networkError: true } };

/** ลิงก์หมดอายุหรือใช้แล้ว */
export const LinkExpired: Story = { args: { state: "link_expired" } };

/** ตั้งรหัสผ่านสำเร็จ */
export const Done: Story = { args: { state: "done" } };

/** API ไม่รับรหัสผ่าน (เงื่อนไขที่หน้าเว็บไม่ได้ตรวจ) */
export const ServerRejected: Story = {
  args: { defaultPassword: "abcdefghij1", defaultConfirm: "abcdefghij1", error: "รหัสผ่านต้องอย่างน้อย 10 ตัวอักษร" },
};
