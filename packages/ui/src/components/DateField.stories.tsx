import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { DateField, type DateFieldProps } from "./DateField";
import { thaiLongDate } from "./calendar";

const TODAY = "2026-12-14";

/** Keeps the picked date so the field can be tried out. */
function Controlled(props: DateFieldProps) {
  const [value, setValue] = useState(props.value);
  return <DateField {...props} value={value} onChange={(d) => { setValue(d); props.onChange(d); }} />;
}

const meta = {
  title: "Components/DateField",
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

const birthday = { label: "วันเกิด", size: "lg", yearPicker: true, format: thaiLongDate, placeholder: "เลือกวันเกิด", min: "1946-12-14", max: TODAY, today: undefined, defaultMonth: "2008-12-14" } satisfies Partial<DateFieldProps>;

/** วันเกิดในหน้าสมัครงาน: ช่องสูงแบบฟอร์มมือถือ เลือกเดือนและปี พ.ศ. จาก dropdown */
export const Birthday: Story = { args: birthday };

/** วันเกิด เปิดปฏิทิน: เริ่มที่ปีที่อายุครบ 18 */
export const BirthdayOpen: Story = { args: { ...birthday, initialOpen: true } };

/** วันเกิดที่เลือกแล้ว: ไม่แสดงวันในสัปดาห์ */
export const BirthdaySelected: Story = { args: { ...birthday, value: "2003-05-14" } };
