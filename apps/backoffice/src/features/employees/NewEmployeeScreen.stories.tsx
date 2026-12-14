import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { NewEmployeeScreen } from "./NewEmployeeScreen";
import { EMPLOYEES } from "./sample";
import { MASTER_POSITIONS } from "../settings/sample";
import { SITES } from "../sample-data";
import { DesktopFrame } from "../../storybook/frames";

const meta = {
  title: "Backoffice/Employees/New",
  component: NewEmployeeScreen,
  parameters: { layout: "centered" },
  decorators: [(Story) => <DesktopFrame><Story /></DesktopFrame>],
  args: {
    role: "hr",
    userName: "วรรณา ศรีสุข",
    sites: SITES,
    siteId: "all",
    positions: MASTER_POSITIONS,
    employees: EMPLOYEES,
    badges: { applicants: 4, offsite: 2, "time-entries": 1 },
    onCreate: fn(() => "EMP-0160"),
    onBack: fn(),
    onSiteChange: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof NewEmployeeScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ฟอร์มเปล่า: กะเริ่มต้น จ.–ศ. 09:00–17:00 */
export const Empty: Story = {};

/** กดบันทึกโดยไม่กรอก */
export const Errors: Story = { args: { showErrors: true, initial: { shift: { days: [], start: "09:00", end: "09:00" } } } };

/** เบอร์โทรซ้ำกับพนักงานคนอื่น */
export const DuplicatePhone: Story = {
  args: {
    showErrors: true,
    initial: { firstName: "มานพ", lastName: "ศรีทอง", phone: EMPLOYEES[9].phone, email: "manop@example.com", siteId: "siam", positionId: "cashier" },
  },
};

/** บันทึกแล้ว: ได้รหัสพนักงาน ส่งลิงก์ตั้ง PIN แล้ว */
export const Saved: Story = {
  args: { savedCode: "EMP-0160", initial: { firstName: "มานพ", lastName: "ศรีทอง", email: "manop@example.com" } },
};

/** API ไม่รับ เช่น เบอร์ซ้ำกับพนักงานที่หน้านี้ยังไม่รู้จัก */
export const SaveFailed: Story = {
  args: {
    initial: { firstName: "มานพ", lastName: "ศรีทอง", phone: "0812345678", email: "manop@example.com", siteId: "siam", positionId: "server" },
    initialError: "เบอร์นี้เป็นของพนักงานคนอื่นแล้ว",
  },
};
