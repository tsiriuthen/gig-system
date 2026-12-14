import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { ForgotPasswordScreen } from "./ForgotPasswordScreen";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Auth/ForgotPassword",
  component: ForgotPasswordScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: { onSubmit: fn() },
} satisfies Meta<typeof ForgotPasswordScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ยังไม่กรอก */
export const Empty: Story = {};

/** กรอกอีเมลแล้ว */
export const Filled: Story = { args: { defaultEmail: "wanna@company.co.th" } };

/** กำลังส่ง */
export const Submitting: Story = { args: { defaultEmail: "wanna@company.co.th", submitting: true } };

/** ส่งแล้ว: ข้อความเดียวกันไม่ว่าอีเมลจะมีบัญชีหรือไม่ */
export const Sent: Story = { args: { defaultEmail: "wanna@company.co.th", sent: true } };

/** เชื่อมต่อไม่ได้ */
export const NetworkError: Story = { args: { defaultEmail: "wanna@company.co.th", networkError: true } };
