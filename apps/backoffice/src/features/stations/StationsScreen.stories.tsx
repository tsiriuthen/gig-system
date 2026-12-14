import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { StationsScreen } from "./StationsScreen";
import { NOW_AT, STATIONS, manyStations } from "./sample";
import { MANY_SITES, SITE_INFOS } from "../sites/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Stations",
  component: StationsScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    now: NOW_AT,
    siteInfos: SITE_INFOS,
    stations: STATIONS,
    setupUrl: "timeclock.example.com/station/setup",
    badges: { applicants: 4, offsite: 5, "time-entries": 9 },
    makeCode: () => "K7QM-4XPA",
    onAction: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof StationsScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * แบบ A: ทุกเครื่องในตารางเดียว เครื่องที่มีปัญหาขึ้นก่อน
 * ห้องพนักงาน สยาม ออฟไลน์ในเวลาทำการ (นับบนเมนู) ส่วนทองหล่อยังไม่เปิดร้าน (ไม่นับ)
 */
export const Overview: Story = {};

/** เลือกสาขาบนแถบบน: เห็นเฉพาะเครื่องของสาขานั้น */
export const OneSite: Story = { args: { siteId: "siam" } };

/** เพิ่มเครื่อง: เลือกสาขาและตั้งชื่อเครื่อง (R13-Q2) */
export const AddStation: Story = { args: { initialAdding: true } };

export const AddStationErrors: Story = {
  args: { initialAdding: true, showErrors: true, initialDraft: { siteId: "siam", name: "หน้าร้าน" } },
};

/** ไม่ได้เลือกอะไรเลยแล้วกดสร้าง */
export const AddStationEmpty: Story = { args: { initialAdding: true, showErrors: true } };

/** รหัสตั้งค่า แสดงครั้งเดียวหลังสร้าง (R13-Q3) */
export const CodeCreated: Story = { args: { initialCode: { stationId: "st4", code: "K7QM-4XPA" } } };

/** รอลงทะเบียน: ไม่แสดงรหัสซ้ำ สร้างรหัสใหม่หรือยกเลิกได้ รหัสที่หมดอายุแล้วเอาออกได้ */
export const Pending: Story = { args: { initialTab: "pending" } };

/** เครื่องออฟไลน์ (ไม่ส่งสัญญาณเกิน 5 นาที, R13-Q1) */
export const Offline: Story = { args: { initialTab: "offline" } };

export const AllOnline: Story = {
  args: { initialTab: "offline", stations: STATIONS.filter((s) => s.id !== "st2" && s.id !== "st5") },
};

/** เปลี่ยนชื่อเครื่องในแถว */
export const Rename: Story = { args: { initialRename: { id: "st1", name: "หน้าร้าน ชั้น 1" } } };

export const RenameErrors: Story = { args: { initialRename: { id: "st1", name: "ห้องพนักงาน" }, showErrors: true } };

/** ยืนยันก่อนยกเลิกเครื่อง: สาขายังเหลือเครื่องอื่น */
export const ConfirmRevoke: Story = { args: { initialRevoke: "st2" } };

/** ยกเลิกเครื่องสุดท้ายของสาขา: เตือนว่าพนักงานจะลงเวลาไม่ได้ */
export const RevokeLastStation: Story = { args: { initialRevoke: "st5" } };

/** เครื่องที่ยกเลิกแล้ว ดูย้อนหลังได้ */
export const Revoked: Story = { args: { initialTab: "revoked" } };

/** สาขาที่เปิดอยู่แต่ไม่มีเครื่อง: แสดงเตือนเหนือตาราง เพราะแบบ A ไม่มีแถวของสาขานั้น */
export const SiteWithoutStation: Story = { args: { stations: STATIONS.filter((s) => s.siteId !== "thonglor") } };

/** 124 สาขา หลายร้อยเครื่อง: แบ่งหน้า ค้นหาด้วยชื่อเครื่องหรือสาขา */
export const ManyStations: Story = { args: { siteInfos: MANY_SITES, stations: [...STATIONS, ...manyStations(MANY_SITES.slice(4))] } };

export const SearchStations: Story = {
  args: { siteInfos: MANY_SITES, stations: [...STATIONS, ...manyStations(MANY_SITES.slice(4))], initialQuery: "เชียงใหม่" },
};

export const SearchNoResults: Story = { args: { initialQuery: "ไม่มีเครื่องนี้" } };

/** ยังไม่มีเครื่องเลย */
export const Empty: Story = { args: { stations: [] } };

/** 23:30: สยามและอารีย์ปิดร้านแล้ว เครื่องที่ปิดไปไม่นับบนเมนู ทองหล่อเปิดถึงตีสอง เครื่องที่ออฟไลน์ถูกนับ */
export const AfterHours: Story = { args: { now: `${TODAY}T23:30` } };

export const Admin: Story = { args: { role: "admin", userName: "ธนา ผู้ดูแล" } };

export const Loading: Story = { args: { state: "loading" } };

export const LoadError: Story = { args: { state: "error" } };

/** The API refused or could not be reached: the action did not happen. */
export const ActionFailed: Story = {
  args: { initialError: "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่" },
};
