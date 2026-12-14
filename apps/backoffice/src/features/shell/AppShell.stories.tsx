import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { AppShell } from "./AppShell";
import { SITES } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Shell",
  component: AppShell,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    current: "dashboard",
    title: "Dashboard",
    badges: { applicants: 4, offsite: 2, "time-entries": 1 },
    onSiteChange: fn(),
    onSignOut: fn(),
    children: <div className="grid h-96 place-items-center rounded-box border border-dashed border-base-300 text-muted">เนื้อหาของหน้า</div>,
  },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

/** HR: every site plus "ทุกสาขา", no payroll or Master menu */
export const Hr: Story = {};

/** เมนูบัญชีเปิด: ตั้งค่าโปรไฟล์ (เร็วๆ นี้) กับออกจากระบบ */
export const UserMenuOpen: Story = { args: { userMenuOpen: true } };

/** แอดมิน: every menu */
export const Admin: Story = { args: { role: "admin", userName: "ธนา วงศ์ใหญ่", badges: { applicants: 4, offsite: 2, payroll: 3 } } };

/** ผู้บริหารที่ดูแล 2 สาขา: switch between them, no "ทุกสาขา" */
export const ManagerTwoSites: Story = {
  args: { role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "siam", badges: { applicants: 1, offsite: 3, payroll: 1 } },
};

/** ผู้บริหารที่ดูแลสาขาเดียว: site name only */
export const ManagerOneSite: Story = {
  args: { role: "manager", userName: "สุดา แก้วดี", sites: SITES.slice(1, 2), siteId: "ari", badges: { offsite: 1 } },
};

/** ไม่มีงานค้าง: no badges */
export const NothingPending: Story = { args: { badges: {} } };

/** อยู่ที่เมนูอื่น */
export const OtherMenuActive: Story = { args: { current: "offsite", title: "คำขอนอกสถานที่" } };
