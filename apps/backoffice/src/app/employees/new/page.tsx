"use client";

import { useShell } from "@/features/session/session";
import { NewEmployeeScreen } from "@/features/employees/NewEmployeeScreen";
import { createEmployee, loadEmployees, withMessage } from "@/features/employees/api";
import { usePageData } from "@/features/employees/usePageData";

// The phone check against other employees runs here first; the API checks it again.
export default function NewEmployeePage() {
  const shell = useShell("employees");
  const { data } = usePageData(!!shell, loadEmployees);
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <NewEmployeeScreen
        {...shell.props}
        positions={data?.options.positions ?? []}
        employees={data?.value.employees ?? []}
        onCreate={(form) => withMessage(createEmployee(form))}
      />
    </div>
  );
}
