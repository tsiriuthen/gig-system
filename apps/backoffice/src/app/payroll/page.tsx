"use client";

import { useCallback } from "react";
import { bangkokDate } from "@/features/applicants/api";
import { loadEmployees } from "@/features/employees/api";
import { usePageData } from "@/features/employees/usePageData";
import { loadPayroll, runPayAction } from "@/features/payroll/api";
import { PayrollScreen } from "@/features/payroll/PayrollScreen";
import { refreshBadges, useShell } from "@/features/session/session";
import { loadEntries } from "@/features/time-entries/api";

/** Site managers and admins; HR does not see this menu (payroll.md). Drafts are worked out from the entries. */
export default function PayrollPage() {
  const shell = useShell("payroll");
  const userName = shell?.props.userName ?? "";
  const load = useCallback(async () => {
    const [pay, staff, times] = await Promise.all([loadPayroll(), loadEmployees(), loadEntries(userName)]);
    return { ...pay, employees: staff.employees, entries: times.entries };
  }, [userName]);
  const { data, state, reload } = usePageData(!!shell, load);
  if (!shell) return null;
  const v = data?.value;
  return (
    <div className="h-dvh">
      <PayrollScreen
        {...shell.props}
        state={state}
        today={bangkokDate(new Date())}
        employees={v?.employees ?? NONE}
        entries={v?.entries ?? NONE}
        approvals={v?.approvals ?? NONE}
        positions={v?.positions ?? NONE}
        printOnDownload
        onRetry={reload}
        onAction={(code, month, a) => runPayAction(code, month, a)?.finally(() => void refreshBadges())}
      />
    </div>
  );
}

const NONE: never[] = [];
