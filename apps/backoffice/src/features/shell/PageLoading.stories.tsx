import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { PageLoading } from "./PageLoading";
import { SITES } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Shell/Page loading",
  component: PageLoading,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    current: "employees",
    title: "พนักงาน",
    badges: { applicants: 4 },
    onSiteChange: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof PageLoading>;

export default meta;
type Story = StoryObj<typeof meta>;

/** กดเมนู "พนักงาน" แล้ว ระหว่างรอหน้าใหม่: เมนูเลือกรายการใหม่ทันที เนื้อหาเป็นแถบเทา */
export const Hr: Story = {};

/** ผู้บริหาร: กดเมนู "ค่าแรง" */
export const Manager: Story = {
  args: { role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "siam", current: "payroll", title: "ค่าแรง" },
};
