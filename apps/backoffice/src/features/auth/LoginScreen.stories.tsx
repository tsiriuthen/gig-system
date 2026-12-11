import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { LoginScreen } from "./LoginScreen";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Auth/Login",
  component: LoginScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: { onSubmit: fn() },
} satisfies Meta<typeof LoginScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

const filled = { defaultEmail: "wanna@company.co.th", defaultPassword: "gig-2569-pass" };

/** ยังไม่กรอก: ปุ่มกดไม่ได้ */
export const Empty: Story = {};

/** กรอกครบ */
export const Filled: Story = { args: filled };

/** กำลังเข้าสู่ระบบ */
export const Submitting: Story = { args: { ...filled, submitting: true } };

/** อีเมลหรือรหัสผ่านผิด */
export const InvalidCredentials: Story = { args: { ...filled, error: { kind: "invalid_credentials" } } };

/** ผิดซ้ำ เหลือโอกาสน้อย */
export const FewAttemptsLeft: Story = { args: { ...filled, error: { kind: "invalid_credentials", attemptsLeft: 2 } } };

/** ถูกล็อก 15 นาที */
export const Locked: Story = { args: { ...filled, error: { kind: "locked", minutesLeft: 12 } } };

/** บัญชีถูกปิดโดยแอดมิน */
export const Disabled: Story = { args: { ...filled, error: { kind: "disabled" } } };

/** หมดเวลาการใช้งาน */
export const SessionExpired: Story = { args: { defaultEmail: "wanna@company.co.th", sessionExpired: true } };

/** เชื่อมต่อไม่ได้ */
export const NetworkError: Story = { args: { ...filled, error: { kind: "network" } } };
