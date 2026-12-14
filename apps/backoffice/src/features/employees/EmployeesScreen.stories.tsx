import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { EmployeesScreen } from "./EmployeesScreen";
import { BUSY_EMPLOYEES, DECLINED, EMPLOYEES } from "./sample";
import { SITE_MANAGERS } from "../applicants/sample";
import { MASTER_POSITIONS, SITE_RATES } from "../settings/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Employees",
  component: EmployeesScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    employees: EMPLOYEES,
    positions: MASTER_POSITIONS,
    rates: SITE_RATES,
    managers: SITE_MANAGERS,
    badges: { applicants: 4, offsite: 2, "time-entries": 1 },
    onAction: fn(),
    onOpenFull: fn(),
    onCreate: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof EmployeesScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** HR: แท็บ "ทำงานอยู่" เรียงตามชื่อ ช่วงจ้างเหลือไม่เกิน 7 วันเป็นสีเหลือง กดแถวเพื่อเปิดแผงด้านขวา */
export const HrActive: Story = {};

/** HR แท็บ "รออนุมัติ": คำขอขยายช่วงจ้างและจ้างซ้ำที่ส่งให้ผู้บริหารแล้ว */
export const HrRequestTab: Story = { args: { initialTab: "request" } };

/** HR แท็บ "พ้นช่วงจ้าง" */
export const HrEndedTab: Story = { args: { initialTab: "ended" } };

/** ทุกสถานะ */
export const AllTab: Story = { args: { initialTab: "all" } };

/** แผงด้านขวา: พนักงานชั่วคราวที่ทำงานอยู่ ขอขยายช่วง พักงาน หรือเลิกจ้างได้ */
export const DrawerActive: Story = { args: { initialOpenCode: "EMP-0142" } };

/** ช่วงจ้างใกล้หมด */
export const DrawerEndingSoon: Story = { args: { initialOpenCode: "EMP-0131" } };

/** ยังไม่ตั้ง PIN: ส่งลิงก์อีกครั้งได้ */
export const DrawerPinNotSet: Story = { args: { initialOpenCode: "EMP-0138" } };

/** รอเริ่มงาน */
export const DrawerUpcoming: Story = { args: { initialTab: "upcoming", initialOpenCode: "EMP-0145" } };

/** ฟอร์มขอขยายช่วงจ้าง: เลือกวันสิ้นสุดใหม่ ค่าแรงใช้อัตราปัจจุบัน */
export const DrawerExtendForm: Story = { args: { initialOpenCode: "EMP-0131", initialMode: "extend" } };

/** ฟอร์มขอขยายช่วงจ้าง: ยังไม่เลือกวัน */
export const DrawerExtendErrors: Story = { args: { initialOpenCode: "EMP-0131", initialMode: "extend", showErrors: true } };

/** HR: คำขอขยายช่วงรอผู้บริหารอนุมัติ ยกเลิกคำขอได้ */
export const DrawerRequestPending: Story = { args: { initialTab: "request", initialOpenCode: "EMP-0127" } };

/** HR: ผู้บริหารไม่อนุมัติคำขอ เห็นเหตุผล */
export const DrawerDeclined: Story = {
  args: { employees: EMPLOYEES.map((e) => (e.code === DECLINED.code ? DECLINED : e)), initialOpenCode: DECLINED.code },
};

/** พ้นช่วงจ้าง: จ้างซ้ำได้ */
export const DrawerEnded: Story = { args: { initialTab: "ended", initialOpenCode: "EMP-0119" } };

/** ฟอร์มจ้างซ้ำ: เลือกสาขา ตำแหน่ง และช่วงวันที่ใหม่ */
export const DrawerRehireForm: Story = { args: { initialTab: "ended", initialOpenCode: "EMP-0119", initialMode: "rehire" } };

/** พักงาน: เปิดกลับหรือเลิกจ้างได้ */
export const DrawerSuspended: Story = { args: { initialTab: "suspended", initialOpenCode: "EMP-0124" } };

/** เลิกจ้างแล้ว: ทำอะไรต่อไม่ได้ */
export const DrawerTerminated: Story = { args: { initialTab: "terminated", initialOpenCode: "EMP-0108" } };

/** ยืนยันก่อนพักงาน: บอกผลที่จะเกิดและต้องใส่เหตุผล */
export const ConfirmSuspend: Story = { args: { initialOpenCode: "EMP-0142", initialConfirm: "suspend" } };

/** ยืนยันพักงานโดยไม่ใส่เหตุผล */
export const ConfirmSuspendNoReason: Story = { args: { initialOpenCode: "EMP-0142", initialConfirm: "suspend", showErrors: true } };

/** ยืนยันก่อนเลิกจ้าง: คนที่มีคำขอค้างอยู่ คำขอจะถูกยกเลิกด้วย */
export const ConfirmTerminate: Story = { args: { initialTab: "request", initialOpenCode: "EMP-0127", initialConfirm: "terminate" } };

const managerArgs = { role: "manager" as const, userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "all" as const };

/** ผู้บริหารสาขาสยามและอารีย์: เห็นเฉพาะพนักงานสาขาตัวเอง เริ่มที่คำขอรออนุมัติ */
export const Manager: Story = { args: { ...managerArgs } };

/** ผู้บริหาร: อนุมัติหรือไม่อนุมัติการขยายช่วงจ้าง */
export const ManagerApprove: Story = { args: { ...managerArgs, initialOpenCode: "EMP-0127" } };

/** ผู้บริหาร: ไม่อนุมัติ ใส่เหตุผลให้ HR */
export const ManagerDecline: Story = { args: { ...managerArgs, initialOpenCode: "EMP-0127", initialMode: "decline" } };

/** ผู้บริหาร: พนักงานที่ทำงานอยู่ ดูได้อย่างเดียว */
export const ManagerReadOnly: Story = { args: { ...managerArgs, initialTab: "active", initialOpenCode: "EMP-0142" } };

/** แอดมิน: จัดการและอนุมัติได้ทุกสาขา */
export const AdminRequest: Story = { args: { role: "admin", userName: "สมศักดิ์ ผู้ดูแล", initialTab: "request", initialOpenCode: "EMP-0112" } };

/** ค้นหาด้วยรหัสพนักงาน */
export const SearchByCode: Story = { args: { initialQuery: "EMP-0021" } };

export const NoSearchResults: Story = { args: { initialQuery: "ไม่มีชื่อนี้" } };

/** 62 คน: แบ่งหน้า */
export const Busy: Story = { args: { employees: BUSY_EMPLOYEES } };

export const Empty: Story = { args: { employees: [] } };

export const Loading: Story = { args: { state: "loading" } };

export const LoadError: Story = { args: { state: "error" } };

/** API ไม่รับคำสั่ง หรือเชื่อมต่อไม่ได้: ไม่มีอะไรเปลี่ยน */
export const ActionFailed: Story = { args: { initialError: "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่" } };
