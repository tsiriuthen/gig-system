import { PayrollScreen } from "@/features/payroll/PayrollScreen";
import { PAY_APPROVALS, PAY_ENTRIES } from "@/features/payroll/sample";
import { MASTER_POSITIONS } from "@/features/settings/sample";
import { EMPLOYEES } from "@/features/employees/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up. HR does not see this menu: shown as an admin.
export default function PayrollPage() {
  return (
    <div className="h-dvh">
      <PayrollScreen
        role="admin"
        userName="ธนา ผู้ดูแล"
        sites={SITES}
        siteId="all"
        today={TODAY}
        employees={EMPLOYEES}
        entries={PAY_ENTRIES}
        approvals={PAY_APPROVALS}
        positions={MASTER_POSITIONS}
      />
    </div>
  );
}
