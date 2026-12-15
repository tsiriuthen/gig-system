"use client";

import { bangkokDate } from "@/features/applicants/api";
import { loadEmployees, runEmployeeAction, withMessage } from "@/features/employees/api";
import { usePageData } from "@/features/employees/usePageData";
import { refreshBadges, useShell } from "@/features/session/session";
import { ShiftsScreen } from "@/features/shifts/ShiftsScreen";

// Shifts and leave are the employees' own (shifts.md); leave recorded here goes through the employee API.
export default function ShiftsPage() {
  const shell = useShell("shifts");
  const { data, state, reload } = usePageData(!!shell, loadEmployees);
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <ShiftsScreen
        {...shell.props}
        state={state}
        today={data?.value.today ?? bangkokDate(new Date())}
        employees={data?.value.employees ?? []}
        onRetry={reload}
        onAction={(code, action) => withMessage(runEmployeeAction(code, action)).finally(() => void refreshBadges())}
      />
    </div>
  );
}
