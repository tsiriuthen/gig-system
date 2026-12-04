import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { StatusBadge } from "./StatusBadge";

const meta = {
  title: "Components/StatusBadge",
  component: StatusBadge,
  args: { children: "ทำงานอยู่", tone: "success", dot: true },
  argTypes: {
    tone: { control: "inline-radio", options: ["neutral", "success", "warning", "error", "info"] },
  },
} satisfies Meta<typeof StatusBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const AllTones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <StatusBadge tone="neutral">นอกเวลางาน</StatusBadge>
      <StatusBadge tone="success" dot>ทำงานอยู่</StatusBadge>
      <StatusBadge tone="warning">พักเบรก</StatusBadge>
      <StatusBadge tone="warning">รออนุมัติ</StatusBadge>
      <StatusBadge tone="error">ไม่อนุมัติ</StatusBadge>
      <StatusBadge tone="info">กำลังทำงาน</StatusBadge>
    </div>
  ),
};
