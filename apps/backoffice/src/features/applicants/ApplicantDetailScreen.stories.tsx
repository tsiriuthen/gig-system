import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { SampleApplicantDetailScreen } from "./SampleScreens";
import { APPLICANTS, SITE_MANAGERS } from "./sample";
import { MASTER_POSITIONS, SITE_RATES } from "../settings/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const byId = (id: string) => APPLICANTS.find((a) => a.id === id);

const meta = {
  title: "Backoffice/Applicants/Detail",
  component: SampleApplicantDetailScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    applicant: byId("ap1"),
    positions: MASTER_POSITIONS,
    rates: SITE_RATES,
    managers: SITE_MANAGERS,
    badges: { applicants: 4, offsite: 2 },
    onAction: fn(),
    onBack: fn(),
    onSiteChange: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof SampleApplicantDetailScreen>;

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

const withJob = (id: string, siteId: string, positionId: string) => {
  const a = byId(id)!;
  return { ...a, employment: { siteId, positionId, start: "2026-12-10", end: "2027-01-08", ...(a.employment?.note ? { note: a.employment.note } : {}) } };
};

/** ค่าแรงจาก Master: อารีย์ พนักงานต้อนรับยังไม่ได้ตั้ง ส่งให้ผู้บริหารไม่ได้ (settings.md) */
export const HrRateNotSet: Story = { args: { applicant: withJob("ap1", "ari", "host"), showErrors: true } };

/** แอดมินตั้งอัตราใหม่ไว้ล่วงหน้า: บอกว่าถ้าอนุมัติตั้งแต่ 1 ม.ค. จะได้ 72 บาท (R16-Q3) */
export const HrRateSetAhead: Story = { args: { applicant: withJob("ap1", "thonglor", "server") } };

/** ตำแหน่งที่ปิดใช้งานแล้ว (R16-Q2): ไม่ขึ้นให้เลือก ใบที่ถูกส่งกลับซึ่งเลือกไว้เดิมต้องเปลี่ยน */
export const HrInactivePosition: Story = { args: { applicant: withJob("ap1", "siam", "barista"), showErrors: true } };

/** ผู้บริหารทองหล่อ: อัตราที่ล็อกคืออัตราวันที่อนุมัติ */
export const ManagerApproveRateAhead: Story = {
  args: { role: "manager", userName: "อรุณี แก้วใส", sites: SITES.slice(2), siteId: "thonglor", applicant: { ...withJob("ap5", "thonglor", "server"), status: byId("ap5")!.status } },
};

/** กำลังโหลดใบสมัครจาก API */
export const Loading: Story = { args: { state: "loading" } };

/** โหลดไม่ได้ มีปุ่มลองอีกครั้ง */
export const LoadError: Story = { args: { state: "error" } };

/** อนุมัติแล้วแต่ส่งอีเมลตั้ง PIN ไม่สำเร็จ: ยังรับเข้าทำงาน มีคำเตือนและปุ่มส่งใหม่ */
export const HiredPinEmailFailed: Story = {
  args: {
    role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "siam",
    applicant: { ...byId("ap8")!, pinEmail: { sent: false, to: byId("ap8")!.email } },
    initialNotice: { text: `รับ${byId("ap8")!.firstName} ${byId("ap8")!.lastName}แล้ว แต่ส่งอีเมลตั้ง PIN ไม่สำเร็จ กดส่งใหม่ได้`, tone: "warning" },
  },
};

/** ทำรายการไม่ได้เพราะมีคนเปลี่ยนสถานะไปก่อน (API ตอบ 409) */
export const ActionConflict: Story = {
  args: { initialNotice: { text: "ใบสมัครนี้ถูกเปลี่ยนสถานะไปแล้ว โหลดใหม่เพื่อดูสถานะล่าสุด", tone: "error" } },
};

/** กำลังส่งรายการ: ปุ่มกดไม่ได้จนกว่า API ตอบ */
export const Busy: Story = { args: { applicant: byId("ap5"), role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "siam", busy: true } };
