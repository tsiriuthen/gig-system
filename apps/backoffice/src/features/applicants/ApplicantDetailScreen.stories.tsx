import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { ApplicantDetailScreen } from "./ApplicantDetailScreen";
import { APPLICANTS, POSITIONS, RATES, SITE_MANAGERS } from "./sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const byId = (id: string) => APPLICANTS.find((a) => a.id === id);

const meta = {
  title: "Backoffice/Applicants/Detail",
  component: ApplicantDetailScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    applicant: byId("ap1"),
    positions: POSITIONS,
    rates: RATES,
    managers: SITE_MANAGERS,
    badges: { applicants: 4, offsite: 2 },
    onAction: fn(),
    onBack: fn(),
    onSiteChange: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof ApplicantDetailScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** หน้าเต็มจาก "ดูข้อมูลเต็ม": ข้อมูลทั้งหมด ประวัติ และฟอร์มข้อมูลการจ้างด้านขวา */
export const HrReviewing: Story = {};

/** ผู้บริหารส่งกลับมา */
export const HrReturned: Story = { args: { applicant: byId("ap3") } };

/** HR รอผู้บริหารอนุมัติ */
export const HrWaitingForManager: Story = { args: { applicant: byId("ap5") } };

/** ผู้บริหาร: อนุมัติหรือไม่อนุมัติ */
export const ManagerApprove: Story = {
  args: { role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "siam", applicant: byId("ap5"), badges: { applicants: 2 } },
};

/** รับแล้ว */
export const Hired: Story = { args: { applicant: byId("ap8") } };

/** ไม่รับ */
export const Rejected: Story = { args: { applicant: byId("ap10") } };

/** ไม่พบใบสมัคร หรือไม่ได้ส่งมาสาขาของผู้บริหารคนนี้ */
export const NotFound: Story = { args: { applicant: undefined } };
