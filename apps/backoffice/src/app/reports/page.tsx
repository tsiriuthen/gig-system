import { ReportsScreen } from "@/features/reports/ReportsScreen";
import { REPORT_ENTRIES } from "@/features/reports/sample";
import { EMPLOYEES } from "@/features/employees/sample";
import { LATE_THRESHOLDS } from "@/features/time-entries/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function ReportsPage() {
  return (
    <div className="h-dvh">
      <ReportsScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        today={TODAY}
        employees={EMPLOYEES}
        entries={REPORT_ENTRIES}
        thresholds={LATE_THRESHOLDS}
        initialRange={{ from: "2026-11-01", to: "2026-11-30" }}
      />
    </div>
  );
}
