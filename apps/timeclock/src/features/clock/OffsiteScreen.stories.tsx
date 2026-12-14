import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { MobileFrame } from "../../storybook/frames";
import { OffsiteScreen } from "./OffsiteScreen";

const sites = [
  { id: "siam", name: "สาขาสยาม" },
  { id: "ari", name: "สาขาอารีย์" },
];
const located = { state: "located" as const, lat: 13.7462, lng: 100.5347, accuracy: 12 };
const reason = "ไปช่วยจัดบูธงานอีเวนต์ที่ศูนย์ประชุมตามที่หัวหน้ามอบหมาย";

const meta = {
  title: "Timeclock/Mobile/Offsite",
  component: OffsiteScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <MobileFrame><Story /></MobileFrame>],
  args: { sites, location: located, onSubmit: fn() },
} satisfies Meta<typeof OffsiteScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** เปิดหน้ามา ได้พิกัดแล้ว */
export const Default: Story = {};

/** กำลังหาตำแหน่ง */
export const Locating: Story = { args: { location: { state: "locating" } } };

/** ไม่ให้สิทธิ์ตำแหน่ง ยังส่งได้ */
export const LocationDenied: Story = { args: { location: { state: "denied" }, defaultSiteId: "siam", defaultReason: reason } };

/** กรอกครบ พร้อมส่ง */
export const Filled: Story = { args: { defaultSiteId: "siam", defaultReason: reason } };

/** ขอออกงานนอกสถานที่ */
export const ClockOut: Story = { args: { defaultAction: "clock_out", defaultSiteId: "ari", defaultReason: "ออกไปส่งของให้ลูกค้าที่บางนา เสร็จงานแล้วกลับบ้านเลย" } };

/** กดส่งทั้งที่ยังไม่เลือกสถานที่และเหตุผลสั้นเกินไป */
export const Errors: Story = { args: { defaultReason: "ไปงาน", showErrors: true } };

/** กำลังส่ง */
export const Submitting: Story = { args: { defaultSiteId: "siam", defaultReason: reason, submitting: true } };

/** ส่งสำเร็จ รออนุมัติ */
export const Success: Story = { args: { defaultSiteId: "siam", defaultReason: reason, result: { kind: "success", requestNo: "OS-2569-0087" } } };

/** อยู่นอกช่วงเวลาทำงาน */
export const OutsideHours: Story = { args: { defaultSiteId: "siam", defaultReason: reason, result: { kind: "outside_hours" } } };

/** มีคำขอเดิมรออนุมัติอยู่ */
export const AlreadyPending: Story = { args: { defaultSiteId: "siam", defaultReason: reason, result: { kind: "already_pending" } } };

/** ส่งไม่ได้เพราะเน็ต */
export const NetworkError: Story = { args: { defaultSiteId: "siam", defaultReason: reason, result: { kind: "network" } } };

/** Server ไม่รับ เช่น ขอออกงานทั้งที่ยังไม่ได้เข้างาน */
export const Refused: Story = { args: { defaultAction: "clock_out", defaultSiteId: "siam", defaultReason: reason, result: { kind: "refused", detail: "ยังไม่ได้เข้างาน" } } };
