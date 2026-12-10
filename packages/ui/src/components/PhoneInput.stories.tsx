import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { FieldLabel } from "./FieldLabel";
import { PhoneInput, type PhoneInputProps } from "./PhoneInput";

function Controlled(props: Omit<PhoneInputProps, "value" | "onChange"> & { initial?: string }) {
  const { initial = "", ...rest } = props;
  const [value, setValue] = useState(initial);
  return (
    <div className="w-80">
      <FieldLabel htmlFor={rest.id} className="mb-2 block text-sm font-semibold">
        เบอร์โทร
      </FieldLabel>
      <PhoneInput {...rest} value={value} onChange={setValue} />
      <p className="mt-2 text-sm text-muted">พิมพ์ได้เฉพาะตัวเลข สูงสุด 10 หลัก ({value.length}/10)</p>
    </div>
  );
}

const meta = {
  title: "Components/PhoneInput",
  component: Controlled,
  args: { id: "phone", initial: "" },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const Filled: Story = { args: { initial: "0812345678" } };
export const Invalid: Story = { args: { initial: "08123", invalid: true } };
export const Disabled: Story = { args: { initial: "0812345678", disabled: true } };
