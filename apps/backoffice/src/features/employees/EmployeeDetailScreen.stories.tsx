import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { EmployeeDetailScreen } from "./EmployeeDetailScreen";
import { EMPLOYEES } from "./sample";
import { POSITIONS, RATES, SITE_MANAGERS } from "../applicants/sample";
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
    positions: POSITIONS,
    rates: RATES,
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

export const NotFound: Story = { args: { employee: undefined } };
