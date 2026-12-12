import type { ComponentType, SVGProps } from "react";
import {
  ApplicantIcon, BuildingIcon, CalendarIcon, ChartIcon, ClockIcon, DashboardIcon,
  MonitorIcon, PeopleIcon, PinIcon, SettingsIcon, WalletIcon,
} from "./icons";

export type Role = "admin" | "hr" | "manager";

export const roleLabel: Record<Role, string> = {
  admin: "แอดมินระบบ",
  hr: "HR",
  manager: "ผู้บริหารสถานที่",
};

export type NavKey =
  | "dashboard" | "applicants" | "employees" | "offsite" | "time-entries" | "shifts"
  | "sites" | "stations" | "reports" | "payroll" | "settings";

export interface NavItem {
  key: NavKey;
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  roles: Role[];
}

/** Menu order follows the module order agreed in the intake (F2). See docs/requirements/backoffice/dashboard.md. */
export const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", label: "Dashboard", href: "/", icon: DashboardIcon, roles: ["admin", "hr", "manager"] },
  { key: "applicants", label: "ใบสมัคร", href: "/applicants", icon: ApplicantIcon, roles: ["admin", "hr", "manager"] },
  // Managers see their own sites read-only and approve term requests there (employees.md, OQ-9).
  { key: "employees", label: "พนักงาน", href: "/employees", icon: PeopleIcon, roles: ["admin", "hr", "manager"] },
  { key: "offsite", label: "คำขอนอกสถานที่", href: "/offsite", icon: PinIcon, roles: ["admin", "hr", "manager"] },
  { key: "time-entries", label: "รายการลงเวลา", href: "/time-entries", icon: ClockIcon, roles: ["admin", "hr", "manager"] },
  { key: "shifts", label: "กะงาน", href: "/shifts", icon: CalendarIcon, roles: ["admin", "hr"] },
  { key: "sites", label: "สถานที่", href: "/sites", icon: BuildingIcon, roles: ["admin", "hr"] },
  { key: "stations", label: "เครื่อง Station", href: "/stations", icon: MonitorIcon, roles: ["admin", "hr"] },
  { key: "reports", label: "รายงาน", href: "/reports", icon: ChartIcon, roles: ["admin", "hr", "manager"] },
  { key: "payroll", label: "ค่าแรง", href: "/payroll", icon: WalletIcon, roles: ["admin", "manager"] },
  { key: "settings", label: "ผู้ใช้และข้อมูล Master", href: "/settings", icon: SettingsIcon, roles: ["admin"] },
];

export const navFor = (role: Role) => NAV_ITEMS.filter((item) => item.roles.includes(role));
