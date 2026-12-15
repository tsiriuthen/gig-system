import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { TimeEntriesScreen } from "./TimeEntriesScreen";
import { BUSY_ENTRIES, LATE_THRESHOLDS, LOCKED_MONTHS, TIME_ENTRIES } from "./sample";
import { SITES, TODAY, YESTERDAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/TimeEntries",
  component: TimeEntriesScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    entries: TIME_ENTRIES,
    lateThresholds: LATE_THRESHOLDS,
    lockedMonths: LOCKED_MONTHS,
    badges: { applicants: 4, offsite: 5 },
    onAction: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof TimeEntriesScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** HR พนักงานชั่วคราว: แท็บรอปรับเวลา รวมทุกรายการที่ยังไม่ได้ปรับก่อนอนุมัติค่าแรง เก่าสุดขึ้นก่อน (R9-Q3) */
export const TempToAdjust: Story = {};

/** ลืมลงเวลาออก ระบบปิดให้: ต้องปรับเวลาออก */
export const AutoClosed: Story = { args: { initialOpenId: "te1" } };

/** ฟอร์มปรับเวลา: ปุ่มปัดเป็นเลขกลม และชั่วโมงก่อนและหลัง */
export const AdjustForm: Story = { args: { initialOpenId: "te1", initialMode: "edit" } };

/** บันทึกโดยไม่ใส่เหตุผลและไม่เปลี่ยนเวลา */
export const AdjustErrors: Story = { args: { initialOpenId: "te1", initialMode: "edit", showErrors: true } };

/** เวลาตรงอยู่แล้ว: กด "เวลาถูกต้อง" ได้โดยไม่ต้องแก้ */
export const ConfirmAsIs: Story = { args: { initialOpenId: "te14" } };

/** ย้ายสาขาโดยไม่ออกงาน */
export const SiteSwitch: Story = { args: { initialOpenId: "te2" } };

/** แท็บทั้งหมด: ล่าสุดขึ้นก่อน มีป้ายสายตามเกณฑ์ของแต่ละสาขา */
export const TempAll: Story = { args: { initialTab: "all" } };

/** สายเกินเกณฑ์สาขาสยาม 15 นาที */
export const Late: Story = { args: { initialTab: "all", initialOpenId: "te9" } };

/** ปรับเวลาแล้ว: ประวัติบอกเวลาเดิม ผู้ปรับ และเหตุผล */
export const Adjusted: Story = { args: { initialTab: "all", initialOpenId: "te11" } };

/** คำขอนอกสถานที่ไม่อนุมัติ ปรับเวลาที่นี่ได้ถ้าตัดสินผิด (R6-Q3) */
export const RejectedOffsite: Story = { args: { initialTab: "all", initialOpenId: "te12" } };

/** คำขอนอกสถานที่ที่ยังไม่ตัดสิน: ลิงก์ไปหน้าคำขอนอกสถานที่ */
export const OffsitePending: Story = { args: { initialTab: "all", initialOpenId: "te6" } };

/** ยังทำงานอยู่ ปรับได้หลังออกงาน */
export const StillWorking: Story = { args: { initialTab: "all", initialOpenId: "te7" } };

/** เดือนที่อนุมัติค่าแรงแล้ว แก้ไม่ได้ */
export const Locked: Story = { args: { initialTab: "all", initialOpenId: "te13" } };

/** พนักงานประจำ: แยกจากพนักงานชั่วคราว ไม่มีการปรับเวลา แท็บรออนุมัติคือวันที่ไม่มีกะ (R9-Q1, R9-Q2) */
export const PermanentPending: Story = { args: { initialView: "permanent" } };

/** ลงเวลาในวันที่ไม่มีกะ: อนุมัติเพื่อใช้ประกอบการขอ OT */
export const NoShiftDay: Story = { args: { initialView: "permanent", initialOpenId: "te4" } };

/** ไม่อนุมัติ: ต้องใส่เหตุผล */
export const RejectNoReason: Story = { args: { initialView: "permanent", initialOpenId: "te4", initialMode: "reject", showErrors: true } };

/** พนักงานประจำลืมลงเวลาออก: ดูได้อย่างเดียว ไม่ต้องปรับ */
export const PermanentReadOnly: Story = { args: { initialView: "permanent", initialTab: "all", initialOpenId: "te16" } };

export const PermanentAll: Story = { args: { initialView: "permanent", initialTab: "all" } };

const managerArgs = { role: "manager" as const, userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "all" as const };

/** ผู้บริหารสาขาสยามและอารีย์: ไม่เห็นสาขาทองหล่อ */
export const Manager: Story = { args: { ...managerArgs } };

/** วันไม่มีกะของผู้บริหารเอง: ไม่มีปุ่มอนุมัติ (R1-Q6) */
export const ManagerOwnNoShift: Story = { args: { ...managerArgs, initialView: "permanent", initialOpenId: "te15" } };

/** กรองตามวันที่ */
export const FilterByDate: Story = { args: { initialTab: "all", initialDate: YESTERDAY } };

export const Search: Story = { args: { initialTab: "all", initialQuery: "วิภา" } };

export const NoResults: Story = { args: { initialTab: "all", initialQuery: "ไม่มีชื่อนี้" } };

/** ปรับเวลาครบแล้ว */
export const NothingToAdjust: Story = { args: { entries: TIME_ENTRIES.filter((e) => e.employeeType === "temp" && e.status === "edited") } };

/** 76 รายการ: แบ่งหน้า */
export const Busy: Story = { args: { entries: BUSY_ENTRIES } };

export const Loading: Story = { args: { state: "loading" } };

export const LoadError: Story = { args: { state: "error" } };

/** API ไม่รับ เช่น มีคนปรับรายการนี้ไปก่อนแล้ว: ฟอร์มยังเปิดอยู่ */
export const ActionFailed: Story = {
  args: { initialOpenId: "te1", initialMode: "edit", initialError: "รายการนี้ถูกเปลี่ยนไปแล้ว โหลดใหม่เพื่อดูสถานะล่าสุด" },
};
