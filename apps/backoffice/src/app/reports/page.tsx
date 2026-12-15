"use client";

import { useCallback, useState } from "react";
import { bangkokDate } from "@/features/applicants/api";
import { loadEmployees } from "@/features/employees/api";
import { usePageData } from "@/features/employees/usePageData";
import { loadReport } from "@/features/reports/api";
import { presets, type Range } from "@/features/reports/report";
import { ReportsScreen } from "@/features/reports/ReportsScreen";
import { useShell } from "@/features/session/session";

/** HR and admins see every site, site managers their own. Each range chosen loads its entries. */
export default function ReportsPage() {
  const shell = useShell("reports");
  const userName = shell?.props.userName ?? "";
  const [today] = useState(() => bangkokDate(new Date()));
  const [range, setRange] = useState<Range>(() => presets(today)[0].range);
  const load = useCallback(async () => {
    const [report, staff] = await Promise.all([loadReport(range, userName), loadEmployees()]);
    return { ...report, employees: staff.employees };
  }, [range, userName]);
  const { data, state, reload } = usePageData(!!shell, load);
  if (!shell) return null;
  const v = data?.value;
  return (
    <div className="h-dvh">
      <ReportsScreen
        {...shell.props}
        state={state}
        today={today}
        initialRange={range}
        employees={v?.employees ?? NONE}
        entries={v?.entries ?? NONE}
        thresholds={v?.thresholds ?? NO_THRESHOLDS}
        onRangeChange={setRange}
        onRetry={reload}
      />
    </div>
  );
}

const NONE: never[] = [];
const NO_THRESHOLDS = {};
