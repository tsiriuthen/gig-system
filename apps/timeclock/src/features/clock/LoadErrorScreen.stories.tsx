import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { MobileFrame } from "../../storybook/frames";
import { LoadErrorScreen } from "./LoadErrorScreen";

const meta = {
  title: "Timeclock/Mobile/Load error",
  component: LoadErrorScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <MobileFrame><Story /></MobileFrame>],
  args: { onRetry: fn() },
} satisfies Meta<typeof LoadErrorScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** หน้าหลักหรือประวัติโหลดจาก API ไม่ได้ */
export const Default: Story = {};
