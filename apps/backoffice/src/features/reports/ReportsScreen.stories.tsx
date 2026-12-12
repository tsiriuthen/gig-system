import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { ReportsScreen } from "./ReportsScreen";
import { MANY_EMPLOYEES, MANY_ENTRIES, REPORT_ENTRIES } from "./sample";
import { EMPLOYEES } from "../employees/sample";
import { LATE_THRESHOLDS } from "../time-entries/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const NOVEMBER = { from: "2026-11-01", to: "2026-11-30" };

const meta = {
  title: "Backoffice/Reports",
  component: ReportsScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    employees: EMPLOYEES,
    entries: REPORT_ENTRIES,
    thresholds: LATE_THRESHOLDS,
    initialRange: NOVEMBER,
    badges: { applicants: 4, offsite: 5, "time-entries": 9, stations: 1 },
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof ReportsScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** แบบ A: ชั่วโมงรายคนของพนักงานชั่วคราว เดือน พ.ย. ชั่วโมงจริงกับชั่วโมงที่ปรับแล้ว และรายการที่ยังรอปรับ (R14-Q2) */
export const TempHours: Story = {};

/** เดือนนี้ (1–2 ธ.ค.): ยังไม่ได้ปรับเลย ชั่วโมงปรับแล้วเป็น 0 */
export const ThisMonth: Story = { args: { initialRange: undefined } };

/** KPI ของพนักงานประจำ: สาย ขาด ออกก่อน (R14-Q3) วางเมาส์บนตัวเลขเพื่อดูวันที่ */
export const PermanentKpi: Story = { args: { initialType: "permanent" } };

/** มาสาย: คนที่สายบ่อยสุดขึ้นก่อน */
export const LateTemp: Story = { args: { initialTab: "late" } };

export const LatePermanent: Story = { args: { initialType: "permanent", initialTab: "late" } };

/** ต่อสาขา: ชั่วโมงรวมของพนักงานชั่วคราวแต่ละสาขา */
export const SitesTemp: Story = { args: { initialTab: "sites" } };

export const SitesPermanent: Story = { args: { initialType: "permanent", initialTab: "sites" } };

/** เรียงตามคอลัมน์: ขาดมากสุดขึ้นก่อน */
export const SortByAbsent: Story = { args: { initialType: "permanent", initialSort: { key: "absent", desc: true } } };

/** เลือกช่วงวันที่เอง (R14-Q1) */
export const CustomRange: Story = { args: { initialRange: { from: "2026-11-16", to: "2026-11-22" } } };

/** วันเริ่มอยู่หลังวันสิ้นสุด */
export const RangeError: Story = { args: { initialRange: { from: "2026-11-30", to: "2026-11-01" } } };

/** ช่วงที่ไม่มีใครทำงาน */
export const NoData: Story = { args: { initialRange: { from: "2026-08-01", to: "2026-08-31" } } };

/** เดือนก่อนไม่มีใครสาย */
export const NobodyLate: Story = { args: { initialTab: "late", entries: REPORT_ENTRIES.map((e) => ({ ...e, in: e.shift?.start ?? e.in, original: e.original && { ...e.original, in: e.shift?.start ?? e.in } })) } };

/** 150 คน: แบ่งหน้า */
export const ManyPeople: Story = { args: { employees: MANY_EMPLOYEES, entries: MANY_ENTRIES } };

export const Search: Story = { args: { employees: MANY_EMPLOYEES, entries: MANY_ENTRIES, initialQuery: "ศิริพร" } };

export const SearchNoResults: Story = { args: { initialQuery: "ไม่มีคนนี้" } };

/** เลือกสาขาบนแถบบน */
export const OneSite: Story = { args: { siteId: "siam" } };

/** ผู้บริหารสถานที่: เห็นเฉพาะสาขาที่ดูแล (A1) */
export const Manager: Story = {
  args: { role: "manager", userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "all", badges: { applicants: 1, offsite: 3, payroll: 1 } },
};

export const Admin: Story = { args: { role: "admin", userName: "ธนา ผู้ดูแล" } };

export const Loading: Story = { args: { state: "loading" } };

export const LoadError: Story = { args: { state: "error" } };
