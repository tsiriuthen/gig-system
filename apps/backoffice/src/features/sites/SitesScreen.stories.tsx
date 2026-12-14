import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { SitesScreen } from "./SitesScreen";
import { MANAGER_CANDIDATES, MANY_SITES, SITE_INFOS, STATION_COUNTS } from "./sample";
import { EMPLOYEES } from "../employees/sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Sites",
  component: SitesScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    siteInfos: SITE_INFOS,
    employees: EMPLOYEES,
    candidates: MANAGER_CANDIDATES,
    stationCounts: STATION_COUNTS,
    badges: { applicants: 4, offsite: 5, "time-entries": 9 },
    onAction: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof SitesScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** แบบ B: รายการสาขาทางซ้าย รายละเอียดทางขวา สาขาที่ปิดอยู่ท้ายรายการ */
export const Overview: Story = {};

/** เปิดตอนที่เลือกสาขาบนแถบบนอยู่แล้ว: ขึ้นสาขานั้น ร้านเปิดข้ามเที่ยงคืน */
export const FromSitePicker: Story = { args: { siteId: "thonglor" } };

/** แก้ข้อมูลสาขา: พิกัดจากลิงก์ Google Maps เวลาทำการ เกณฑ์สาย */
export const Edit: Story = { args: { initialSelected: "ari", initialMode: "edit" } };

/** วางลิงก์ Google Maps แล้วระบบอ่านพิกัดให้ (R12-Q5) */
export const PasteMapsLink: Story = {
  args: { initialSelected: "ari", initialMode: "edit", initialDraft: { locationText: "https://www.google.com/maps/place/Ari/@13.7799,100.5449,17z/data=!3m1!4b1" } },
};

/** ข้อมูลไม่ครบหรือไม่ถูก: ชื่อซ้ำ ลิงก์ย่อ ไม่มีวันเปิด เกณฑ์สายเกิน 60 */
export const EditErrors: Story = {
  args: {
    initialSelected: "ari", initialMode: "edit", showErrors: true,
    initialDraft: { name: "สาขาสยาม", locationText: "https://maps.app.goo.gl/AbCdEf123", hours: { days: [], start: "10:00", end: "10:00" }, lateThreshold: 90 },
  },
};

/** เพิ่มสาขาใหม่ */
export const NewSite: Story = { args: { initialMode: "new" } };

export const NewSiteErrors: Story = { args: { initialMode: "new", showErrors: true, initialDraft: { locationText: "ใกล้ BTS" } } };

/** เพิ่มผู้บริหาร: เลือกจากพนักงานประจำ คนที่ยังไม่มีบัญชีจะได้อีเมลตั้งรหัสผ่าน (R12-Q6) */
export const AddManager: Story = { args: { initialSelected: "ari", initialAddingManager: true } };

/** ผู้บริหารคนสุดท้ายเอาออกไม่ได้ สาขาสยามมี 2 คน: ยืนยันก่อนเอาออก */
export const RemoveManager: Story = { args: { initialSelected: "siam", initialConfirm: { remove: "EMP-0009" } } };

/** ยังมีพนักงาน ปิดสาขาไม่ได้ */
export const CannotClose: Story = { args: { initialSelected: "siam" } };

/** ไม่มีพนักงานแล้ว: ยืนยันก่อนปิดสาขา */
export const ConfirmClose: Story = {
  args: { initialSelected: "ari", employees: EMPLOYEES.filter((e) => e.siteId !== "ari"), initialConfirm: "close" },
};

/** สาขาที่ปิดแล้ว: เปิดกลับได้ */
export const Closed: Story = { args: { initialSelected: "bangna" } };

/** 124 สาขา: รายการเลื่อนได้ในตัว ค้นหาและกรองสถานะได้ */
export const ManySites: Story = { args: { siteInfos: MANY_SITES } };

/** ค้นหาด้วยชื่อหรือที่อยู่ */
export const SearchSites: Story = { args: { siteInfos: MANY_SITES, initialQuery: "ลาดพร้าว" } };

/** กรองเฉพาะสาขาที่ปิดแล้ว */
export const ClosedOnly: Story = { args: { siteInfos: MANY_SITES, initialShow: "closed", initialSelected: "bangna" } };

export const SearchNoResults: Story = { args: { siteInfos: MANY_SITES, initialQuery: "ไม่มีสาขานี้" } };

/** ยังไม่มีสาขาเลย */
export const Empty: Story = { args: { siteInfos: [] } };

export const Admin: Story = { args: { role: "admin", userName: "ธนา ผู้ดูแล" } };

export const Loading: Story = { args: { state: "loading" } };

export const LoadError: Story = { args: { state: "error" } };

/** API ไม่รับ เช่น ชื่อซ้ำกับสาขาที่เพิ่งเพิ่ม: ฟอร์มยังเปิดอยู่ */
export const SaveFailed: Story = { args: { initialSelected: "ari", initialMode: "edit", initialError: "มีสาขาชื่อนี้แล้ว" } };
