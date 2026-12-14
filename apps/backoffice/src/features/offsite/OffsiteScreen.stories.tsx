import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { OffsiteScreen } from "./OffsiteScreen";
import { BUSY_OFFSITE, OFFSITE_REQUESTS, SITE_LOCATIONS } from "./sample";
import { SITES, TODAY } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Offsite",
  component: OffsiteScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    today: TODAY,
    requests: OFFSITE_REQUESTS,
    siteLocations: SITE_LOCATIONS,
    badges: { applicants: 4, "time-entries": 1 },
    onDecide: fn(),
    onSiteChange: fn(),
    onRetry: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof OffsiteScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** HR: คิวรออนุมัติทุกสาขา รอนานสุดขึ้นก่อน อนุมัติได้ทุกใบ รวมคำขอของผู้บริหาร */
export const HrPending: Story = {};

/** ไม่อนุมัติ: ใส่เหตุผลในการ์ด พนักงานจะเห็นข้อความนี้ */
export const RejectForm: Story = { args: { initialRejectId: "os3" } };

/** กดไม่อนุมัติโดยไม่ใส่เหตุผล */
export const RejectNoReason: Story = { args: { initialRejectId: "os3", showErrors: true } };

/** แท็บอนุมัติ: บอกว่าใครอนุมัติ เปลี่ยนผลไม่ได้ */
export const ApprovedTab: Story = { args: { initialTab: "approved" } };

/** แท็บไม่อนุมัติ: พร้อมเหตุผล */
export const RejectedTab: Story = { args: { initialTab: "rejected" } };

export const AllTab: Story = { args: { initialTab: "all" } };

const managerArgs = { role: "manager" as const, userName: "ปกรณ์ มีสุข", sites: SITES.slice(0, 2), siteId: "all" as const };

/** ผู้บริหารสาขาสยามและอารีย์: คำขอของตัวเองไม่มีปุ่มอนุมัติ ไม่เห็นสาขาทองหล่อ */
export const Manager: Story = { args: { ...managerArgs } };

/** ผู้บริหารที่ไม่มีคำขอรอ */
export const ManagerNothingWaiting: Story = {
  args: { ...managerArgs, requests: OFFSITE_REQUESTS.filter((r) => r.status !== "pending") },
};

/** ค้นหาด้วยชื่อ */
export const Search: Story = { args: { initialTab: "all", initialQuery: "วิภา" } };

export const NoSearchResults: Story = { args: { initialQuery: "ไม่มีชื่อนี้" } };

/** 36 คำขอรออนุมัติ: แบ่งหน้า */
export const Busy: Story = { args: { requests: BUSY_OFFSITE } };

export const Empty: Story = { args: { requests: [] } };

export const Loading: Story = { args: { state: "loading" } };

export const LoadError: Story = { args: { state: "error" } };

/** API ไม่รับ เช่น ผู้บริหารคนอื่นตัดสินไปก่อนแล้ว */
export const DecideFailed: Story = { args: { initialError: "คำขอนี้ถูกตัดสินไปแล้ว โหลดใหม่เพื่อดูผล" } };
