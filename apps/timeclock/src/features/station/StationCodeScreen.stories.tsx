import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { DesktopFrame } from "../../storybook/frames";
import { StationCodeScreen } from "./StationCodeScreen";

const somchai = { name: "สมชาย ใจดี", code: "EMP-0142", status: "off_duty" as const };

const meta = {
  title: "Timeclock/Station/CodeEntry",
  component: StationCodeScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: { siteName: "สาขาสยาม", now: "08:52:40", step: "code", onLookup: fn(), onPin: fn(), onAction: fn() },
} satisfies Meta<typeof StationCodeScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ขั้น 1 ยังไม่ได้พิมพ์ */
export const CodeEmpty: Story = {};

/** ขั้น 1 พิมพ์ครบ 4 หลัก */
export const CodeFilled: Story = { args: { defaultCode: "0142" } };

/** ขั้น 1 กำลังค้นหา */
export const CodeLookingUp: Story = { args: { defaultCode: "0142", submitting: true } };

/** ขั้น 1 ไม่พบรหัส */
export const CodeNotFound: Story = { args: { defaultCode: "0999", error: { kind: "code_not_found" } } };

/** ขั้น 2 พบพนักงานแล้ว กรอก PIN */
export const PinEntry: Story = { args: { step: "pin", employee: somchai, defaultPin: "123" } };

/** ขั้น 2 PIN ผิด */
export const WrongPin: Story = { args: { step: "pin", employee: somchai, error: { kind: "wrong_pin", attemptsLeft: 2 } } };

/** ขั้น 2 บัญชีถูกล็อก */
export const Locked: Story = { args: { step: "pin", employee: somchai, error: { kind: "locked", minutesLeft: 14 } } };

/** ขั้น 3 ยังไม่เข้างาน: กดได้แค่เข้างาน */
export const ActionOffDuty: Story = { args: { step: "action", employee: somchai } };

/** ขั้น 3 เข้างานอยู่: ออกงานหรือพักเบรก */
export const ActionOnDuty: Story = { args: { step: "action", employee: { ...somchai, status: "on_duty" } } };

/** ขั้น 3 พักเบรกอยู่: กลับจากเบรกหรือออกงาน */
export const ActionOnBreak: Story = { args: { step: "action", employee: { ...somchai, status: "on_break" } } };

/** ขั้น 3 นอกช่วงเวลาทำงาน */
export const OutsideHours: Story = { args: { step: "action", employee: somchai, error: { kind: "outside_hours" }, now: "07:41:05" } };

/** ใกล้หมดเวลา จะล้างข้อมูลและกลับหน้า QR */
export const IdleTimeout: Story = { args: { step: "action", employee: somchai, idleSecondsLeft: 5 } };

/** เน็ตหลุดระหว่างลงเวลา */
export const NetworkError: Story = { args: { step: "action", employee: somchai, error: { kind: "network" } } };

/** ลงเวลาสำเร็จ */
export const Done: Story = { args: { step: "done", employee: somchai, result: { action: "clock_in", time: "08:52" } } };

/** ลงเวลาสำเร็จแต่สาย */
export const DoneLate: Story = { args: { step: "done", employee: somchai, result: { action: "clock_in", time: "09:14", late: true }, now: "09:14:22" } };

/** Server ไม่รับ เช่น สถานะเปลี่ยนไปแล้วจากมือถือ หรือบัญชีถูกพักงาน */
export const Refused: Story = { args: { step: "action", employee: somchai, error: { kind: "refused", detail: "เข้างานอยู่แล้ว" } } };
