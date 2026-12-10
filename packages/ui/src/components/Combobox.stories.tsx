import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { FieldLabel } from "./FieldLabel";
import { Combobox, type ComboboxProps } from "./Combobox";

const provinces = [
  "กรุงเทพมหานคร", "กระบี่", "กาญจนบุรี", "กาฬสินธุ์", "กำแพงเพชร", "ขอนแก่น", "จันทบุรี", "ฉะเชิงเทรา", "ชลบุรี",
  "ชัยนาท", "ชัยภูมิ", "ชุมพร", "เชียงราย", "เชียงใหม่", "ตรัง", "ตราด", "ตาก", "นครนายก", "นครปฐม", "นครพนม",
  "นครราชสีมา", "นครศรีธรรมราช", "นครสวรรค์", "นนทบุรี", "นราธิวาส", "น่าน", "บึงกาฬ", "บุรีรัมย์", "ปทุมธานี",
  "ประจวบคีรีขันธ์", "ปราจีนบุรี", "ปัตตานี", "พระนครศรีอยุธยา", "พะเยา", "พังงา", "พัทลุง", "พิจิตร", "พิษณุโลก",
  "เพชรบุรี", "เพชรบูรณ์", "แพร่", "ภูเก็ต", "มหาสารคาม", "มุกดาหาร", "แม่ฮ่องสอน", "ยโสธร", "ยะลา", "ร้อยเอ็ด",
  "ระนอง", "ระยอง", "ราชบุรี", "ลพบุรี", "ลำปาง", "ลำพูน", "เลย", "ศรีสะเกษ", "สกลนคร", "สงขลา", "สตูล",
  "สมุทรปราการ", "สมุทรสงคราม", "สมุทรสาคร", "สระแก้ว", "สระบุรี", "สิงห์บุรี", "สุโขทัย", "สุพรรณบุรี",
  "สุราษฎร์ธานี", "สุรินทร์", "หนองคาย", "หนองบัวลำภู", "อ่างทอง", "อำนาจเจริญ", "อุดรธานี", "อุตรดิตถ์",
  "อุทัยธานี", "อุบลราชธานี",
].map((name) => ({ value: name, label: name }));

function Controlled(props: Omit<ComboboxProps, "value" | "onChange" | "options"> & { initial?: string }) {
  const { initial = "", ...rest } = props;
  const [value, setValue] = useState(initial);
  return (
    <div className="h-96 w-80">
      <FieldLabel htmlFor={rest.id} className="mb-2 block text-sm font-semibold">
        จังหวัด
      </FieldLabel>
      <Combobox {...rest} options={provinces} value={value} onChange={setValue} />
    </div>
  );
}

const meta = {
  title: "Components/Combobox",
  component: Controlled,
  args: { id: "province", placeholder: "เลือกจังหวัด", emptyText: "ไม่พบจังหวัดที่ค้นหา" },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const Selected: Story = { args: { initial: "เชียงใหม่" } };
/** เปิดรายการทั้งหมด 77 จังหวัด */
export const Open: Story = { args: { defaultOpen: true } };
/** พิมพ์ค้นหา ชื่อที่ขึ้นต้นด้วยคำค้นจะขึ้นก่อน */
export const Searching: Story = { args: { defaultQuery: "สุ" } };
export const NoResults: Story = { args: { defaultQuery: "โตเกียว" } };
export const Disabled: Story = { args: { disabled: true, placeholder: "เลือกจังหวัด" } };
export const Invalid: Story = { args: { invalid: true } };
