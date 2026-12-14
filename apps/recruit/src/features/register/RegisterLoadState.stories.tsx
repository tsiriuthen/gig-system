import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { MobileFrame } from "../../storybook/frames";
import { RegisterLoadState } from "./RegisterLoadState";

const meta = {
  title: "Recruit/Register/Load",
  component: RegisterLoadState,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <MobileFrame>
        <Story />
      </MobileFrame>
    ),
  ],
  args: { onRetry: fn() },
} satisfies Meta<typeof RegisterLoadState>;

export default meta;
type Story = StoryObj<typeof meta>;

/** กำลังโหลดสถานที่และที่อยู่จาก API */
export const Loading: Story = {};

/** โหลดไม่ได้ เช่น API ล่ม หรือไม่มีเน็ต */
export const Failed: Story = { args: { failed: true } };
