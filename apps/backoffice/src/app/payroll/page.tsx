"use client";

import { useShell } from "@/features/session/session";
import { PayrollScreen } from "@/features/payroll/PayrollScreen";
import { PAY_APPROVALS, PAY_ENTRIES } from "@/features/payroll/sample";
import { MASTER_POSITIONS } from "@/features/settings/sample";
import { EMPLOYEES } from "@/features/employees/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in user comes from the API (features/session/session.ts). HR does not see this menu: shown as an admin.
export default function PayrollPage() {
  const shell = useShell("payroll");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <PayrollScreen
        {...shell.props}
        today={TODAY}
        employees={EMPLOYEES}
        entries={PAY_ENTRIES}
        approvals={PAY_APPROVALS}
        positions={MASTER_POSITIONS}
      />
    </div>
  );
}
