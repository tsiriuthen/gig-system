"use client";

import { SITE_MANAGERS } from "@/features/applicants/sample";
import { useShell } from "@/features/session/session";
import { EmployeeDetailScreen } from "@/features/employees/EmployeeDetailScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { MASTER_POSITIONS, SITE_RATES } from "@/features/settings/sample";
import { TODAY } from "@/features/sample-data";

export function EmployeePage({ code }: { code: string }) {
  const shell = useShell("employees");
  if (!shell) return null;
  const { role, sites } = shell.props;
  const employee = EMPLOYEES.find((e) => e.code === code);
  // A manager sees only people at their own sites (employees.md, OQ-9).
  const visible = role !== "manager" || (!!employee && sites.some((s) => s.id === employee.siteId));
  return (
    <div className="h-dvh">
      <EmployeeDetailScreen
        {...shell.props}
        today={TODAY}
        employee={visible ? employee : undefined}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
