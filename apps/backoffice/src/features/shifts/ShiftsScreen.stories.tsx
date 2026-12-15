import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { ShiftsScreen } from "./ShiftsScreen";
import { BUSY_EMPLOYEES, EMPLOYEES } from "../employees/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Shifts",
  component: ShiftsScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    employees: EMPLOYEES,
    badges: { applicants: 4, offsite: 5, "time-entries": 9 },
    onAction: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof ShiftsScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** สัปดาห์นี้ทุกสาขา (แบบ A): คน × วัน วันลาแทนกะ แถวล่างนับคนที่มีกะ กดช่องกะเพื่อบันทึกลา (R10-Q1, R10-Q4, R11-Q1) */
export const ThisWeek: Story = {};

/** สาขาเดียว: ไม่แสดงชื่อสาขาใต้ชื่อพนักงาน ช่วงจ้างของประเสริฐจบวันพฤหัส หลังจากนั้นเป็นช่องว่าง */
export const OneSite: Story = { args: { siteId: "siam" } };

/** วันที่ไม่มีใครมีกะ ขึ้นสีแดง (R10-Q3) */
export const DayWithNobody: Story = { args: { siteId: "thonglor" } };

/** สัปดาห์หน้า: พนักงานที่เริ่มงานกลางสัปดาห์มีกะตั้งแต่วันเริ่ม */
export const NextWeek: Story = { args: { siteId: "thonglor", initialWeek: "2026-12-09" } };

/** กดช่องกะเพื่อบันทึกลา: วันที่กดเป็นวันเริ่มและวันสิ้นสุด แก้ให้ลาหลายวันได้ (R11-Q1) */
export const RecordLeave: Story = { args: { initialOpen: { code: "EMP-0015", date: "2026-12-05" } } };

/** ลากิจที่แจ้งล่วงหน้า: เลื่อนไปสัปดาห์นั้นแล้วกดวันแรกที่ลา */
export const AdvanceLeave: Story = {
  args: { initialWeek: "2026-12-16", initialOpen: { code: "EMP-0015", date: "2026-12-17" }, initialLeaveDraft: { type: "personal", end: "2026-12-18", note: "ไปงานแต่งญาติ แจ้งล่วงหน้า" } },
};

/** ลาเกินโควตา บันทึกไม่ได้ */
export const LeaveOverQuota: Story = {
  args: { initialOpen: { code: "EMP-0015", date: "2026-12-01" }, initialLeaveDraft: { type: "personal", end: "2026-12-03" }, showErrors: true },
};

/** กดช่องลา: ดูรายละเอียดและยกเลิกวันลา */
export const LeaveDetail: Story = { args: { initialOpen: { code: "EMP-0142", date: "2026-12-03" } } };

/** ยืนยันก่อนยกเลิกวันลา */
export const ConfirmCancelLeave: Story = { args: { initialOpen: { code: "EMP-0142", date: "2026-12-03" }, initialConfirmCancel: true } };

/** กรองสถานะ "ลา": เห็นเฉพาะคนที่ลาในสัปดาห์นี้ ตัวเลือกบอกจำนวนคน */
export const FilterLeave: Story = { args: { initialFilter: "leave" } };

/** กรองเฉพาะลาป่วย */
export const FilterSick: Story = { args: { initialFilter: "sick" } };

/** ไม่มีใครลาในสัปดาห์นั้น */
export const NobodyOnLeave: Story = { args: { initialFilter: "leave", initialWeek: "2026-12-16" } };

export const Search: Story = { args: { initialQuery: "สุนันทา" } };

export const NoResults: Story = { args: { initialQuery: "ไม่มีชื่อนี้" } };

/** ไม่มีใครมีกะในสัปดาห์นั้น */
export const EmptyWeek: Story = { args: { employees: EMPLOYEES.filter((e) => e.type === "temp"), initialWeek: "2027-03-01" } };

/** พนักงานจำนวนมาก */
export const Busy: Story = { args: { employees: BUSY_EMPLOYEES } };

export const Admin: Story = { args: { role: "admin", userName: "ธนา ผู้ดูแล" } };

export const Loading: Story = { args: { state: "loading" } };

export const LoadError: Story = { args: { state: "error" } };

/** API ไม่รับวันลา เช่น โควตาหมด: หน้าต่างยังเปิดอยู่ */
export const LeaveFailed: Story = {
  args: { initialOpen: { code: "EMP-0015", date: "2026-12-05" }, initialError: "ลากิจเกินโควตาที่เหลือ 0 วัน" },
};
