import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { MobileFrame } from "../../storybook/frames";
import { ScanScreen } from "./ScanScreen";

const meta = {
  title: "Timeclock/Mobile/Scan",
  component: ScanScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <MobileFrame><Story /></MobileFrame>],
  args: { nextAction: "clock_in", camera: "scanning" },
  argTypes: {
    nextAction: { control: "inline-radio", options: ["clock_in", "clock_out"] },
    camera: { control: "select", options: ["starting", "scanning", "sending", "permission_denied", "unavailable"] },
  },
} satisfies Meta<typeof ScanScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** กำลังเปิดกล้อง / ขอสิทธิ์ */
export const Starting: Story = { args: { camera: "starting" } };

/** กล้องพร้อม กำลังหา QR (ยังไม่เข้างาน สแกนแล้วจะเป็นเข้างาน) */
export const ScanningClockIn: Story = {};

/** เข้างานอยู่ สแกนแล้วจะเป็นออกงาน */
export const ScanningClockOut: Story = { args: { nextAction: "clock_out" } };

/** อ่าน QR ได้แล้ว กำลังส่งไป server */
export const Sending: Story = { args: { camera: "sending" } };

/** ไม่ได้ให้สิทธิ์กล้อง */
export const PermissionDenied: Story = { args: { camera: "permission_denied" } };

/** ไม่มีกล้องหรือกล้องถูกแอปอื่นใช้อยู่ */
export const CameraUnavailable: Story = { args: { camera: "unavailable" } };

/** เบราว์เซอร์ไม่มีตัวอ่าน QR (เช่น Safari บน iPhone) */
export const Unsupported: Story = { args: { camera: "unsupported" } };
