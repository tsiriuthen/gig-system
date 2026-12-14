import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { DashboardScreen } from "./DashboardScreen";
import { BUSY_ENTRIES, HR_TASKS, MANAGER_TASKS, SIAM_ENTRIES, SMALL_ENTRIES, YESTERDAY_ENTRIES } from "./sample";
import { NOW, SITES, TODAY, YESTERDAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";
import { EMPLOYEES } from "../employees/sample";
import { withLeaves } from "./leave";

// Time entries plus the leave recorded on each employee, as the API will send them.
const SMALL_TODAY_ENTRIES = withLeaves(SMALL_ENTRIES, EMPLOYEES, TODAY);
const SIAM_TODAY_ENTRIES = withLeaves(SIAM_ENTRIES, EMPLOYEES, TODAY);
const YESTERDAY_LEAVE_ENTRIES = withLeaves(YESTERDAY_ENTRIES, EMPLOYEES, YESTERDAY);


const meta = {
  title: "Backoffice/Dashboard",
  component: DashboardScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    date: TODAY,
    today: TODAY,
    now: NOW,
    tasks: HR_TASKS,
    entries: SMALL_TODAY_ENTRIES,
    onSiteChange: fn(),
    onDateChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof DashboardScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

function WithDateState(args: ComponentProps<typeof DashboardScreen>) {
  const [date, setDate] = useState(args.date);
  const entries = date === TODAY ? SMALL_TODAY_ENTRIES : date === YESTERDAY ? YESTERDAY_LEAVE_ENTRIES : [];
  return <DashboardScreen {...args} date={date} entries={entries} onDateChange={setDate} />;
}

/** HR ดูทุกสาขา วันนี้ */
export const HrAllSites: Story = {};

/** ลองกด ‹ › หรือเลือกวันที่: 2 ธ.ค. = วันนี้, 1 ธ.ค. = เมื่อวาน, วันอื่นไม่มีกะ */
export const DateNavigation: Story = { render: (args) => <WithDateState {...args} /> };

/** เปิดปฏิทิน: ชื่อเดือนภาษาไทย ปี พ.ศ. วันหลังวันนี้กดไม่ได้ */
export const CalendarOpen: Story = { args: { date: YESTERDAY, entries: YESTERDAY_LEAVE_ENTRIES, calendarOpen: true } };

/** ดูย้อนหลัง: วันที่จบไปแล้ว ไม่มีคนทำงานอยู่ "ยังไม่มา" กลายเป็น "ขาดงาน" */
export const PastDay: Story = { args: { date: YESTERDAY, entries: YESTERDAY_LEAVE_ENTRIES } };

/** ย้อนหลังไปวันที่ไม่มีกะ */
export const PastDayNoShifts: Story = { args: { date: "2026-11-30", entries: [] } };

/** พนักงาน 100 คน: ตารางแบ่ง 10 หน้า */
export const Busy100Staff: Story = { args: { entries: BUSY_ENTRIES } };

/** ค้นหาด้วยรหัสพนักงาน */
export const SearchByCode: Story = { args: { entries: BUSY_ENTRIES, initialQuery: "EMP-031" } };

/** เลือกเวลา 08:00: เห็นทุกกะที่ทำงานคร่อม 08:00 (06:00–15:00, 08:00–17:00) */
export const FilterByTime: Story = { args: { entries: BUSY_ENTRIES, initialTime: "08:00" } };

/** เปิดรายการสถานะ: แต่ละสถานะมีจุดสีหน้าชื่อ */
export const StatusMenuOpen: Story = {
  args: { entries: BUSY_ENTRIES },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "สถานะ" }));
  },
};

/** กรองเฉพาะคนที่ยังไม่มา */
export const FilterNotArrived: Story = { args: { entries: BUSY_ENTRIES, initialStatus: "not_arrived" } };

/** หน้ากลางของตาราง: เลขหน้ามี … ทั้งสองข้าง */
export const MiddlePage: Story = { args: { entries: BUSY_ENTRIES, initialPage: 5 } };

/** หน้าที่ 2 ของตาราง */
export const SecondPage: Story = { args: { entries: BUSY_ENTRIES, initialPage: 2 } };

/** ค้นหาแล้วไม่เจอ */
export const NoSearchResults: Story = { args: { initialQuery: "วิชัย" } };

/** ผู้บริหารที่ดูแล 2 สาขา ดูสาขาสยาม */
export const ManagerTwoSites: Story = {
  args: { role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "siam", entries: SIAM_TODAY_ENTRIES, tasks: MANAGER_TASKS },
};

/** แอดมิน */
export const Admin: Story = { args: { role: "admin", userName: "ธนา วงศ์ใหญ่", tasks: [...HR_TASKS, MANAGER_TASKS[2]] } };

/** ไม่มีงานค้าง: เมนูซ้ายไม่มีตัวเลข */
export const NothingPending: Story = { args: { tasks: [] } };

/** ทุกคนมาตรงเวลา */
export const EveryoneOnTime: Story = {
  args: {
    tasks: [],
    entries: SMALL_TODAY_ENTRIES.map((e) =>
      e.status === "late" || e.status === "not_arrived" || e.status === "offsite_pending"
        ? { ...e, status: "working" as const, clockIn: `${String(Number(e.shift.slice(0, 2)) - 1).padStart(2, "0")}:55` }
        : e,
    ),
  },
};

/** วันนี้ไม่มีกะ */
export const NoShiftsToday: Story = { args: { tasks: [], entries: [] } };

/** กำลังโหลด */
export const Loading: Story = { args: { state: "loading" } };

/** โหลดไม่ได้ */
export const LoadError: Story = { args: { state: "error" } };

/** กรองเฉพาะคนลา: ป้ายบอกประเภทการลา ไม่นับเป็นคนที่ต้องมา */
export const FilterOnLeave: Story = { args: { entries: BUSY_ENTRIES, initialStatus: "on_leave" } };
