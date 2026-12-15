import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { SettingsScreen } from "./SettingsScreen";
import { MANY_RATES, MANY_SITES, MASTER_POSITIONS, QUOTAS, SITE_RATES, USERS, USER_CANDIDATES } from "./sample";
import { EMPLOYEES } from "../employees/sample";
import { SITE_INFOS } from "../sites/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Settings",
  component: SettingsScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "admin",
    userName: "ธนา ผู้ดูแล",
    me: "EMP-0001",
    sites: SITES,
    siteId: "all",
    siteInfos: SITE_INFOS,
    today: TODAY,
    users: USERS,
    candidates: USER_CANDIDATES,
    positions: MASTER_POSITIONS,
    rates: SITE_RATES,
    quotas: QUOTAS,
    quotasUpdated: { at: "2025-01-10", by: "ธนา ผู้ดูแล" },
    employees: EMPLOYEES,
    badges: { applicants: 1, offsite: 3, "time-entries": 4, payroll: 3 },
    onAction: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof SettingsScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** แบบ B: เมนูย่อยด้านซ้าย เริ่มที่ผู้ใช้ */
export const Users: Story = {};

/** เพิ่มผู้ใช้: เลือกจากพนักงานประจำเท่านั้น (R16-Q1) */
export const AddUser: Story = { args: { initial: { addUser: true } } };
export const AddUserErrors: Story = { args: { initial: { addUser: true }, showErrors: true } };
export const AddUserNoCandidates: Story = { args: { candidates: [], initial: { addUser: true } } };

export const ChangeRole: Story = { args: { initial: { userConfirm: { kind: "role", code: "EMP-0002" } } } };
export const DisableManager: Story = { args: { initial: { userConfirm: { kind: "disable", code: "EMP-0003" } } } };
export const EnableUser: Story = { args: { initial: { userConfirm: { kind: "enable", code: "EMP-0011" } } } };

/** แอดมินคนเดียว: เปลี่ยน role หรือปิดบัญชีตัวเองไม่ได้ */
export const OnlyAdmin: Story = { args: { users: USERS.filter((u) => u.code !== "EMP-0004") } };

export const UserSearchNoResults: Story = { args: { initial: { query: "ไม่มีคนนี้" } } };

/** ตำแหน่ง: ปิดใช้งานแทนการลบ (R16-Q2) */
export const Positions: Story = { args: { initialSection: "positions" } };
export const PositionDuplicate: Story = { args: { initialSection: "positions", initial: { positionName: "แคชเชียร์" }, showErrors: true } };
export const PositionRename: Story = { args: { initialSection: "positions", initial: { positionEdit: { id: "host", name: "" } }, showErrors: true } };
export const PositionDeactivate: Story = { args: { initialSection: "positions", initial: { positionConfirm: "server" } } };

/** ค่าแรง: รายการต่อสาขาและตำแหน่ง อารีย์ยังไม่ตั้งพนักงานต้อนรับ ทองหล่อตั้งไว้ล่วงหน้า (R16-Q3) */
export const Rates: Story = { args: { initialSection: "rates" } };
export const RatesOneSite: Story = { args: { initialSection: "rates", siteId: "thonglor" } };
export const RateScheduled: Story = { args: { initialSection: "rates", initial: { rateFilter: "scheduled" } } };
export const SetRate: Story = { args: { initialSection: "rates", initial: { rateEdit: "thonglor:server" } } };
export const SetRateFirst: Story = { args: { initialSection: "rates", initial: { rateEdit: "ari:host" } } };
export const SetRateErrors: Story = {
  args: { initialSection: "rates", initial: { rateEdit: "siam:server", rateDraft: { rate: "65.555", from: "2026-11-01" } }, showErrors: true },
};
export const CancelScheduledRate: Story = { args: { initialSection: "rates", initial: { rateCancel: "thonglor:server" } } };

/** 124 สาขา × 4 ตำแหน่ง: ค้นหาและแบ่งหน้า */
export const ManyRates: Story = { args: { initialSection: "rates", siteInfos: MANY_SITES, rates: MANY_RATES } };
export const RatesSearch: Story = { args: { initialSection: "rates", siteInfos: MANY_SITES, rates: MANY_RATES, initial: { query: "เชียงใหม่" } } };

/** วันลา: แก้ได้ ไม่น้อยกว่าขั้นต่ำตามกฎหมาย */
export const Leave: Story = { args: { initialSection: "leave" } };
export const LeaveErrors: Story = {
  args: { initialSection: "leave", initial: { leaveDraft: { sick: "20", personal: "", vacation: "6.5" } }, showErrors: true },
};

export const Loading: Story = { args: { state: "loading" } };
export const LoadError: Story = { args: { state: "error" } };

/** API ไม่รับ เช่น แอดมินคนสุดท้าย: ข้อมูลยังเหมือนเดิม */
export const ActionFailed: Story = { args: { initialError: "ต้องมีแอดมินที่ใช้งานอยู่อย่างน้อย 1 คน" } };
