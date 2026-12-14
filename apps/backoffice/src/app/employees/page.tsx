"use client";

import { refreshBadges, useShell } from "@/features/session/session";
import { EmployeesScreen } from "@/features/employees/EmployeesScreen";
import { loadEmployees, runEmployeeAction, withMessage } from "@/features/employees/api";
import { usePageData } from "@/features/employees/usePageData";
import { bangkokDate } from "@/features/applicants/api";

export default function EmployeesPage() {
  const shell = useShell("employees");
  const { data, state, reload } = usePageData(!!shell, loadEmployees);
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <EmployeesScreen
        {...shell.props}
        state={state}
        today={data?.value.today ?? bangkokDate(new Date())}
        employees={data?.value.employees ?? []}
        positions={data?.options.positions ?? []}
        rates={data?.options.rates ?? []}
        managers={data?.options.managers ?? {}}
        onRetry={reload}
        onAction={(code, action) => withMessage(runEmployeeAction(code, action)).finally(() => void refreshBadges())}
      />
    </div>
  );
}
