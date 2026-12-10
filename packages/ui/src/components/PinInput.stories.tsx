import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { FieldLabel } from "./FieldLabel";
import { PinInput, type PinInputProps } from "./PinInput";

function Controlled(props: Omit<PinInputProps, "value" | "onChange"> & { initial?: string }) {
  const { initial = "", ...rest } = props;
  const [value, setValue] = useState(initial);
  return (
    <div className="w-80">
      <FieldLabel htmlFor={rest.id} className="mb-2 block text-sm font-semibold">
        PIN 6 หลัก
      </FieldLabel>
      <PinInput {...rest} value={value} onChange={setValue} />
    </div>
  );
}

const meta = {
  title: "Components/PinInput",
  component: Controlled,
  args: { id: "pin", initial: "" },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const PartlyFilled: Story = { args: { initial: "123" } };
export const Invalid: Story = { args: { initial: "111111", invalid: true } };
export const Large: Story = { args: { initial: "12", size: "lg" } };
export const Disabled: Story = { args: { initial: "", disabled: true } };
