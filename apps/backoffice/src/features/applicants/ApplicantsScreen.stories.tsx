import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { SampleApplicantsScreen } from "./SampleScreens";
import { APPLICANTS, BUSY_APPLICANTS, SITE_MANAGERS } from "./sample";
import { MASTER_POSITIONS, SITE_RATES } from "../settings/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Applicants",
  component: SampleApplicantsScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    applicants: APPLICANTS,
    positions: MASTER_POSITIONS,
    rates: SITE_RATES,
    managers: SITE_MANAGERS,
    badges: { offsite: 2, "time-entries": 1 },
    onAction: fn(),
    onOpenFull: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof SampleApplicantsScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** HR: เริ่มที่แท็บ "กำลังพิจารณา" รอนานสุดขึ้นก่อน ใบที่ผู้บริหารส่งกลับมีป้าย กดแถวเพื่อเปิดแผงด้านขวา */
export const HrReviewing: Story = {};

/** HR แท็บ "รอผู้บริหารอนุมัติ": มีคอลัมน์สาขาที่ส่งไป */
export const HrAwaitingTab: Story = { args: { initialTab: "awaiting_approval" } };

/** แท็บ "ทั้งหมด": คอลัมน์สุดท้ายเป็นสถานะ */
export const AllTab: Story = { args: { initialTab: "all" } };

/** แผงเปิด: ใบใหม่ HR กรอกข้อมูลการจ้างแล้วส่งให้ผู้บริหาร */
export const DrawerHrNew: Story = { args: { initialOpenId: "ap2" } };

/** แผงเปิด: กดส่งโดยยังไม่กรอก */
export const DrawerHrMissingFields: Story = { args: { initialOpenId: "ap2", showErrors: true } };

/** แผงเปิด: ผู้บริหารส่งกลับมา พร้อมเหตุผล ฟอร์มเติมค่าเดิมไว้ให้ */
export const DrawerHrReturned: Story = { args: { initialOpenId: "ap3" } };

/** แผงเปิด: HR กด "ไม่รับ" ต้องใส่เหตุผล */
export const DrawerHrReject: Story = { args: { initialOpenId: "ap1", initialMode: "reject" } };

/** แผงเปิด: HR ดูใบที่ส่งไปแล้ว รอผู้บริหาร ดึงกลับมาแก้ได้ */
export const DrawerHrWaitingForManager: Story = { args: { initialTab: "awaiting_approval", initialOpenId: "ap5" } };

/** แผงเปิด: ใบที่รับแล้ว */
export const DrawerHired: Story = { args: { initialTab: "hired", initialOpenId: "ap8" } };

/** แผงเปิด: ใบที่ไม่รับ */
export const DrawerRejected: Story = { args: { initialTab: "rejected", initialOpenId: "ap10" } };

const managerArgs = { role: "manager" as const, userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "siam" as const };

/** ผู้บริหารสาขาสยาม: เห็นเฉพาะใบที่ส่งมาสาขาตัวเอง ไม่มีแท็บกำลังพิจารณาหรือไม่รับ */
export const Manager: Story = { args: { ...managerArgs } };

/** ผู้บริหาร: แผงเปิด อนุมัติหรือไม่อนุมัติ */
export const DrawerManagerApprove: Story = { args: { ...managerArgs, initialOpenId: "ap5" } };

/** ผู้บริหาร: กดอนุมัติ ยืนยันพร้อมค่าแรงและอีเมลที่จะส่งลิงก์ตั้ง PIN */
export const DrawerManagerConfirm: Story = { args: { ...managerArgs, initialOpenId: "ap5", initialMode: "approve" } };

/** ผู้บริหาร: ไม่อนุมัติ ใส่เหตุผลแล้วส่งกลับให้ HR */
export const DrawerManagerReturn: Story = { args: { ...managerArgs, initialOpenId: "ap5", initialMode: "return" } };

/** ผู้บริหารที่ยังไม่มีใบรออนุมัติ */
export const ManagerNothingWaiting: Story = { args: { ...managerArgs, applicants: APPLICANTS.filter((a) => a.status !== "awaiting_approval") } };

/** แอดมิน: แท็บแบบ HR และอนุมัติได้ด้วย */
export const AdminApprove: Story = { args: { role: "admin", userName: "ธนา วงศ์ใหญ่", initialTab: "awaiting_approval", initialOpenId: "ap7" } };

/** 60 ใบ: แบ่งหน้า */
export const Busy: Story = { args: { applicants: BUSY_APPLICANTS } };

/** ค้นหาด้วยเบอร์โทร */
export const SearchByPhone: Story = { args: { applicants: BUSY_APPLICANTS, initialQuery: APPLICANTS[1].phone } };

/** ค้นหาแล้วไม่เจอ */
export const NoSearchResults: Story = { args: { initialQuery: "ไม่มีชื่อนี้" } };

/** ไม่มีใบสมัครเลย */
export const Empty: Story = { args: { applicants: [] } };

export const Loading: Story = { args: { state: "loading" } };
export const LoadError: Story = { args: { state: "error" } };

/** แผงเปิด: รับแล้วแต่ส่งอีเมลตั้ง PIN ไม่สำเร็จ กดส่งใหม่ได้ */
export const DrawerHiredPinEmailFailed: Story = {
  args: {
    initialTab: "hired",
    initialOpenId: "ap8",
    applicants: APPLICANTS.map((a) => (a.id === "ap8" ? { ...a, pinEmail: { sent: false, to: a.email } } : a)),
  },
};

/** API ไม่รับรายการ เช่น สาขาและตำแหน่งยังไม่มีค่าแรง ข้อความแดงมุมซ้ายล่าง */
export const ActionRejectedByApi: Story = {
  args: { initialOpenId: "ap2", initialNotice: { text: "สาขาและตำแหน่งนี้ยังไม่ได้ตั้งค่าแรง ติดต่อแอดมินระบบ", tone: "error" } },
};
