"use client";

import { useShell } from "@/features/demo/session";
import { NewEmployeeScreen } from "@/features/employees/NewEmployeeScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { MASTER_POSITIONS } from "@/features/settings/sample";

// Sample data until the API is wired up; the signed-in demo user comes from features/demo/session.ts.
export default function NewEmployeePage() {
  const shell = useShell("employees");
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <NewEmployeeScreen {...shell.props} positions={MASTER_POSITIONS} employees={EMPLOYEES} />
    </div>
  );
}
