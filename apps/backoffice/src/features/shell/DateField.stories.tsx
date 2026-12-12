import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { DateField } from "./DateField";
import { TODAY } from "../sample-data";

/** Keeps the picked date so the field can be tried out. */
function Controlled(props: ComponentProps<typeof DateField>) {
  const [value, setValue] = useState(props.value);
  return <DateField {...props} value={value} onChange={(d) => { setValue(d); props.onChange(d); }} />;
}

const meta = {
  title: "Backoffice/Components/DateField",
  component: DateField,
  parameters: { layout: "centered" },
  decorators: [(Story) => <div className="h-[26rem] w-80 p-4"><Story /></div>],
  args: { label: "วันเริ่ม", value: "", min: TODAY, today: TODAY, onChange: fn() },
  render: (args) => <Controlled {...args} />,
} satisfies Meta<typeof DateField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ยังไม่เลือก */
export const Empty: Story = {};

/** เลือกแล้ว: แสดงวันแบบไทย ปี พ.ศ. */
export const Selected: Story = { args: { value: "2026-12-09" } };

/** เปิดปฏิทิน: วันก่อน `min` กดไม่ได้ */
export const Open: Story = { args: { value: "2026-12-09", initialOpen: true } };

/** ยังไม่กรอกตอนกดส่ง */
export const Invalid: Story = { args: { invalid: true } };
