import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { MobileFrame } from "../../storybook/frames";
import { ScanResultScreen } from "./ScanResultScreen";

const meta = {
  title: "Timeclock/Mobile/ScanResult",
  component: ScanResultScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <MobileFrame><Story /></MobileFrame>],
  args: {
    result: { kind: "success", action: "clock_in", time: "08:52", date: "พฤหัสบดี 4 ธ.ค. 2569", siteName: "สาขาสยาม", shift: "09:00 – 18:00" },
    autoReturnSeconds: 3,
  },
} satisfies Meta<typeof ScanResultScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** เข้างานสำเร็จ */
export const ClockedIn: Story = {};

/** เข้างานสำเร็จแต่สาย */
export const ClockedInLate: Story = {
  args: { result: { kind: "success", action: "clock_in", time: "09:12", date: "พฤหัสบดี 4 ธ.ค. 2569", siteName: "สาขาสยาม", shift: "09:00 – 18:00", lateMinutes: 12 } },
};

/** ออกงานสำเร็จ แสดงชั่วโมงที่ทำรอบนี้ */
export const ClockedOut: Story = {
  args: { result: { kind: "success", action: "clock_out", time: "18:04", date: "พฤหัสบดี 4 ธ.ค. 2569", siteName: "สาขาสยาม", shift: "09:00 – 18:00", worked: "8 ชม. 54 นาที" } },
};

/** สแกนที่สาขาอื่นทั้งที่ยังไม่ออกงาน: ระบบปิดรายการเดิมให้ */
export const SiteSwitch: Story = {
  args: { result: { kind: "site_switch", time: "13:10", date: "อังคาร 2 ธ.ค. 2569", siteName: "สาขาอารีย์", closedSiteName: "สาขาสยาม", closedWorked: "4 ชม. 15 นาที" } },
};

/** สแกนซ้ำภายใน 1 นาที: ไม่เปลี่ยนสถานะ */
export const DuplicateScan: Story = {
  args: { result: { kind: "duplicate", action: "clock_in", time: "08:52", siteName: "สาขาสยาม" } },
};

/** QR หมดอายุ */
export const QrExpired: Story = { args: { result: { kind: "qr_expired" } } };

/** มาก่อนเวลาที่ลงเวลาได้ */
export const TooEarly: Story = { args: { result: { kind: "outside_hours", opensAt: "08:30", shift: "09:00 – 18:00" } } };

/** ไม่อยู่ในกะและนอกเวลาทำการ */
export const OutsideHours: Story = { args: { result: { kind: "outside_hours" } } };

/** QR จากเครื่องที่ถูกยกเลิก */
export const StationRevoked: Story = { args: { result: { kind: "station_revoked" } } };

/** มือถือไม่มีเน็ต */
export const NetworkError: Story = { args: { result: { kind: "network" } } };
