"use client";

import { useCallback } from "react";
import { bangkokDate } from "@/features/applicants/api";
import { refreshBadges, useShell } from "@/features/session/session";
import { EmployeeDetailScreen } from "@/features/employees/EmployeeDetailScreen";
import { loadEmployee, runEmployeeAction, withMessage } from "@/features/employees/api";
import { usePageData } from "@/features/employees/usePageData";

export function EmployeePage({ code }: { code: string }) {
  const shell = useShell("employees");
  // A site manager gets nothing for people outside their sites (employees.md, OQ-9).
  const load = useCallback(() => loadEmployee(code), [code]);
  const { data, state, reload } = usePageData(!!shell, load);
  if (!shell) return null;
  return (
    <div className="h-dvh">
      <EmployeeDetailScreen
        {...shell.props}
        state={state}
        today={bangkokDate(new Date())}
        employee={data?.value ?? undefined}
        positions={data?.options.positions ?? []}
        rates={data?.options.rates ?? []}
        managers={data?.options.managers ?? {}}
        onRetry={reload}
        onAction={(c, action) => withMessage(runEmployeeAction(c, action)).finally(() => void refreshBadges())}
      />
    </div>
  );
}
