import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { PayrollScreen } from "./PayrollScreen";
import { MANY_EMPLOYEES, MANY_PAY_ENTRIES, PAY_APPROVALS, PAY_ENTRIES, adjust } from "./sample";
import { MASTER_POSITIONS } from "../settings/sample";
import { EMPLOYEES } from "../employees/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Payroll",
  component: PayrollScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "admin",
    userName: "ธนา ผู้ดูแล",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    employees: EMPLOYEES,
    entries: PAY_ENTRIES,
    approvals: PAY_APPROVALS,
    positions: MASTER_POSITIONS,
    badges: { applicants: 1, offsite: 3, "time-entries": 4 },
    onAction: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof PayrollScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * แบบ B: พนักงานชั่วคราวของเดือนก่อน (พ.ย.) คนที่พร้อมอนุมัติขึ้นก่อน
 * อนุมัติทีละคน หนึ่งคนหนึ่งเอกสาร (R15-Q5, R15-Q7)
 */
export const LastMonth: Story = {};

/** ผู้บริหารสถานที่: เห็นและอนุมัติเฉพาะสาขาที่ดูแล (สยาม อารีย์) ยกเลิกการอนุมัติไม่ได้ */
export const Manager: Story = { args: { role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2) } };

export const ManagerApproved: Story = { args: { role: "manager", userName: "อรุณี แก้วใส", sites: SITES.slice(2), initialOpen: "EMP-0112" } };

/** ตรวจเอกสารก่อนอนุมัติ: เป็นร่าง */
export const ReviewDraft: Story = { args: { initialOpen: "EMP-0131" } };

/** ยืนยันอนุมัติ: รายการลงเวลาเดือนนี้ถูกล็อก ออกเอกสารเลขใหม่ */
export const ConfirmApprove: Story = { args: { initialOpen: "EMP-0131", initialConfirm: "approve" } };

/** อนุมัติแล้ว: ดาวน์โหลด PDF รายคน (R15-Q3) */
export const Approved: Story = { args: { initialOpen: "EMP-0112" } };

/** แอดมินยกเลิกการอนุมัติได้ พร้อมเหตุผล (R15-Q2) */
export const AdminRevoke: Story = { args: { initialOpen: "EMP-0112", initialConfirm: "revoke" } };

export const AdminRevokeNoReason: Story = {
  args: { initialOpen: "EMP-0112", initialConfirm: "revoke", showErrors: true },
};

/** เคยอนุมัติแล้วแอดมินยกเลิก: กลับมาพร้อมอนุมัติ เห็นเหตุผลเดิม */
export const RevokedBefore: Story = { args: { initialOpen: "EMP-0108" } };

/** ยังมีรายการรอปรับเวลา อนุมัติไม่ได้ (R9-Q3) */
export const NeedsAdjusting: Story = { args: { initialOpen: "EMP-0127" } };

/** ยังมีคำขอนอกสถานที่รอตัดสิน */
export const WaitingOffsite: Story = { args: { initialOpen: "EMP-0142" } };

/** กรองเฉพาะคนที่พร้อมอนุมัติ */
export const ReadyOnly: Story = { args: { initialFilter: "ready" } };

export const BlockedOnly: Story = { args: { initialFilter: "blocked" } };

/** เดือนนี้: ยังไม่จบ อนุมัติไม่ได้ */
export const ThisMonth: Story = { args: { initialMonth: TODAY.slice(0, 7) } };

/** เดือนนี้ ช่วงจ้างของประเสริฐจบ 3 ธ.ค. แล้ว (วันนี้ 5 ธ.ค.): อนุมัติได้ก่อนสิ้นเดือน (R15-Q1) */
export const TermEndedThisMonth: Story = {
  args: {
    today: "2026-12-05",
    initialMonth: "2026-12",
    entries: PAY_ENTRIES.map((e) => (e.date >= "2026-12-01" ? adjust(e) : e)),
    initialOpen: "EMP-0127",
  },
};

/** เดือนที่ไม่มีพนักงานชั่วคราว */
export const NoOne: Story = { args: { initialMonth: "2026-08" } };

/** 150 คน: แบ่งหน้า */
export const ManyPeople: Story = { args: { employees: MANY_EMPLOYEES, entries: MANY_PAY_ENTRIES } };

export const Search: Story = { args: { initialQuery: "ศุภ" } };

export const SearchNoResults: Story = { args: { initialQuery: "ไม่มีคนนี้" } };

export const Loading: Story = { args: { state: "loading" } };

export const LoadError: Story = { args: { state: "error" } };

/** API ไม่รับ เช่น ชั่วโมงเปลี่ยนไปหลังเปิดหน้า: รายการยังเหมือนเดิม */
export const ActionFailed: Story = {
  args: { initialOpen: "EMP-0131", initialError: "ชั่วโมงเปลี่ยนไปแล้ว โหลดใหม่แล้วตรวจอีกครั้ง" },
};
