import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { EmployeeDetailScreen } from "./EmployeeDetailScreen";
import { EMPLOYEES } from "./sample";
import { SITE_MANAGERS } from "../applicants/sample";
import { MASTER_POSITIONS, SITE_RATES } from "../settings/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const by = (code: string) => EMPLOYEES.find((e) => e.code === code);

const meta = {
  title: "Backoffice/Employees/Detail",
  component: EmployeeDetailScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    employee: by("EMP-0142"),
    positions: MASTER_POSITIONS,
    rates: SITE_RATES,
    managers: SITE_MANAGERS,
    badges: { applicants: 4, offsite: 2, "time-entries": 1 },
    onAction: fn(),
    onBack: fn(),
    onSiteChange: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof EmployeeDetailScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** พนักงานชั่วคราวที่ทำงานอยู่ (แบบ A): ข้อมูลทางซ้าย ปุ่มทางขวา */
export const Active: Story = {};

/** แก้กะงาน: เลือกวันและเวลาใหม่ มีผลตั้งแต่พรุ่งนี้ */
export const EditShift: Story = { args: { initialEditingShift: true } };

/** ยังไม่ตั้ง PIN */
export const PinNotSet: Story = { args: { employee: by("EMP-0138") } };

/** คำขอขยายช่วงรอผู้บริหาร ค่าแรงใหม่สูงกว่าช่วงก่อน */
export const RequestPending: Story = { args: { employee: by("EMP-0127") } };

/** ผู้บริหารเปิดคำขอ: อนุมัติหรือไม่อนุมัติ */
export const ManagerApprove: Story = { args: { employee: by("EMP-0127"), role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2) } };

/** พ้นช่วงจ้าง มีหลายช่วงจ้าง */
export const Ended: Story = { args: { employee: by("EMP-0119") } };

export const Suspended: Story = { args: { employee: by("EMP-0124") } };

/** ยืนยันก่อนเลิกจ้าง */
export const ConfirmTerminate: Story = { args: { employee: by("EMP-0124"), initialConfirm: "terminate" } };

export const Terminated: Story = { args: { employee: by("EMP-0108") } };

/** พนักงานประจำ: ไม่มีค่าแรงรายชั่วโมงและช่วงจ้าง */
export const Permanent: Story = { args: { employee: by("EMP-0015") } };

/** วันลา: โควตาคงเหลือปีนี้และรายการลา ผู้ทำงานครบ 1 ปีมีพักร้อน */
export const PermanentLeave: Story = { args: { employee: by("EMP-0015") } };

/** บันทึกลา: เลือกประเภทและช่วงวัน นับเฉพาะวันที่มีกะ */
export const AddLeave: Story = { args: { employee: by("EMP-0015"), initialAddingLeave: true, initialLeaveDraft: { type: "sick", start: "2026-12-07", end: "2026-12-08" } } };

/** ลาเกินโควตา: ลากิจเหลือ 2 วัน */
export const LeaveOverQuota: Story = {
  args: { employee: by("EMP-0015"), initialAddingLeave: true, initialLeaveDraft: { type: "personal", start: "2026-12-07", end: "2026-12-10" }, showErrors: true },
};

/** ยังไม่ครบ 1 ปี: ไม่มีสิทธิ์พักร้อน */
export const NoVacationYet: Story = {
  args: { employee: by("EMP-0021"), initialAddingLeave: true, initialLeaveDraft: { type: "vacation", start: "2026-12-08", end: "2026-12-08" }, showErrors: true },
};

/** ฟอร์มยังไม่กรอก */
export const AddLeaveErrors: Story = { args: { initialAddingLeave: true, showErrors: true } };

/** พนักงานชั่วคราวลาได้ ไม่มีโควตา ลานอกช่วงจ้างไม่ได้ */
export const TempLeaveOutsideTerm: Story = {
  args: { initialAddingLeave: true, initialLeaveDraft: { type: "personal", start: "2027-01-05", end: "2027-01-05" }, showErrors: true },
};

/** ยืนยันก่อนยกเลิกวันลา */
export const CancelLeave: Story = { args: { initialCancelLeaveId: "lv1" } };

/** ผู้บริหารสาขาบันทึกลาให้พนักงานสาขาตัวเองได้ */
export const ManagerLeave: Story = { args: { employee: by("EMP-0015"), role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2) } };

export const NotFound: Story = { args: { employee: undefined } };

/** จ้างซ้ำในสาขาและตำแหน่งที่ยังไม่ได้ตั้งค่าแรงใน Master: ส่งไม่ได้ */
export const RehireRateNotSet: Story = {
  args: { employee: { ...by("EMP-0119")!, positionId: "host" }, initialMode: "rehire", showErrors: true },
};

/** ขยายช่วงจ้างในตำแหน่งที่ปิดใช้งานแล้ว (R16-Q2): ต้องขอจ้างซ้ำในตำแหน่งอื่นแทน */
export const ExtendInactivePosition: Story = {
  args: {
    employee: by("EMP-0131"),
    positions: MASTER_POSITIONS.map((p) => (p.id === "server" ? { ...p, inactive: true } : p)),
    initialMode: "extend",
    showErrors: true,
  },
};

/** กำลังโหลดข้อมูลพนักงานจาก API */
export const Loading: Story = { args: { state: "loading", employee: undefined } };

/** โหลดไม่ได้ */
export const LoadError: Story = { args: { state: "error", employee: undefined } };

/** API ไม่รับคำสั่ง หรือเชื่อมต่อไม่ได้: ไม่มีอะไรเปลี่ยน */
export const ActionFailed: Story = { args: { initialError: "ข้อมูลพนักงานเปลี่ยนไปแล้ว โหลดใหม่แล้วลองอีกครั้ง" } };
