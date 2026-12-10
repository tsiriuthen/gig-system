import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { MultiSelect, type MultiSelectProps } from "./MultiSelect";

const options = [
  { value: "siam", label: "สาขาสยาม", description: "ปทุมวัน กรุงเทพฯ" },
  { value: "ari", label: "สาขาอารีย์", description: "พญาไท กรุงเทพฯ" },
  { value: "bangna", label: "คลังสินค้าบางนา", description: "บางนา กรุงเทพฯ" },
  { value: "rangsit", label: "สาขารังสิต", description: "ธัญบุรี ปทุมธานี" },
  { value: "nonthaburi", label: "สาขางามวงศ์วาน", description: "เมืองนนทบุรี นนทบุรี" },
  { value: "chiangmai", label: "สาขานิมมาน", description: "เมืองเชียงใหม่ เชียงใหม่" },
  { value: "khonkaen", label: "คลังสินค้าขอนแก่น", description: "เมืองขอนแก่น ขอนแก่น" },
  { value: "pattaya", label: "สาขาพัทยากลาง", description: "บางละมุง ชลบุรี" },
];

function Controlled(props: Omit<MultiSelectProps, "value" | "onChange" | "options"> & { initial?: string[] }) {
  const { initial = [], ...rest } = props;
  const [value, setValue] = useState(initial);
  return (
    <div className="h-96 w-96">
      <p className="mb-2 text-sm font-semibold">สถานที่ที่สะดวกไปทำงาน</p>
      <MultiSelect {...rest} options={options} value={value} onChange={setValue} />
    </div>
  );
}

const meta = {
  title: "Components/MultiSelect",
  component: Controlled,
  args: { id: "sites", label: "สถานที่ที่สะดวกไปทำงาน", placeholder: "เลือกสถานที่" },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const Open: Story = { args: { initial: ["ari"], defaultOpen: true } };
export const TwoSelected: Story = { args: { initial: ["siam", "ari"] } };
export const ManySelected: Story = { args: { initial: ["siam", "ari", "bangna"] } };
export const Invalid: Story = { args: { invalid: true } };
/** พิมพ์ค้นหา ตัวที่ตรงจะถูกไฮไลต์ ค้นได้ทั้งชื่อสถานที่และพื้นที่ */
export const Searching: Story = { args: { initial: ["siam"], defaultOpen: true, defaultQuery: "กรุงเทพ" } };
/** ค้นหาแล้วไม่พบ */
export const NoResults: Story = { args: { defaultOpen: true, defaultQuery: "ภูเก็ต" } };
