"use client";

import { useShell } from "@/features/session/session";
import { EmployeesScreen } from "@/features/employees/EmployeesScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { SITE_MANAGERS } from "@/features/applicants/sample";
import { MASTER_POSITIONS, SITE_RATES } from "@/features/settings/sample";
import { TODAY } from "@/features/sample-data";

// Sample data until the API is wired up; the signed-in user comes from the API (features/session/session.ts).
export default function EmployeesPage() {
  const shell = useShell("employees");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <EmployeesScreen
        {...shell.props}
        today={TODAY}
        employees={EMPLOYEES}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
