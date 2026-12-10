import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DesktopFrame } from "../../storybook/frames";
import { StationScreen, type StationFeedItem } from "./StationScreen";

const feed: StationFeedItem[] = [
  { id: "1", name: "สมชาย ใจดี", action: "clock_in", time: "08:52" },
  { id: "2", name: "มาลี แสงทอง", action: "clock_in", time: "08:47" },
  { id: "3", name: "วิทยา ศรีสุข", action: "clock_in", time: "08:45", method: "code" },
  { id: "4", name: "อรุณี พรหมมา", action: "break_start", time: "08:40" },
  { id: "5", name: "ธนพล วงศ์ใหญ่", action: "clock_out", time: "08:31" },
  { id: "6", name: "กมลา ทองดี", action: "clock_in", time: "08:29" },
];

const meta = {
  title: "Timeclock/Station/Home",
  component: StationScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    siteName: "สาขาสยาม",
    stationName: "เครื่องหน้าร้าน",
    now: { time: "08:52:14", date: "พฤหัสบดี 4 ธันวาคม 2569" },
    qr: { token: "site-siam-1796", secondsLeft: 18 },
    connection: "online",
    feed,
  },
  argTypes: { connection: { control: "inline-radio", options: ["online", "offline", "revoked"] } },
} satisfies Meta<typeof StationScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ออนไลน์ แสดง QR และรายการลงเวลาล่าสุด */
export const Online: Story = {};

/** มีคนเพิ่งสแกน: ไฮไลต์คนล่าสุด (พร้อมเสียงติ๊ด) */
export const JustScanned: Story = { args: { justScanned: true } };

/** คนล่าสุดเข้างานสาย */
export const JustScannedLate: Story = {
  args: { justScanned: true, now: { time: "09:12:03", date: "พฤหัสบดี 4 ธันวาคม 2569" }, feed: [{ id: "0", name: "ประยุทธ มั่นคง", action: "clock_in", time: "09:12", late: true }, ...feed] },
};

/** QR ใกล้หมดอายุ */
export const QrExpiringSoon: Story = { args: { qr: { token: "site-siam-1796", secondsLeft: 3 } } };

/** เช้าวันใหม่ ยังไม่มีใครลงเวลา */
export const EmptyFeed: Story = { args: { feed: [], now: { time: "07:58:40", date: "พฤหัสบดี 4 ธันวาคม 2569" } } };

/** เน็ตหลุด: ซ่อน QR */
export const Offline: Story = { args: { connection: "offline", offlineFor: "2 นาที" } };

/** HR ยกเลิกเครื่องนี้แล้ว */
export const Revoked: Story = { args: { connection: "revoked" } };
