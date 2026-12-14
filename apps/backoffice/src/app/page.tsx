import { DashboardScreen } from "@/features/dashboard/DashboardScreen";
import { HR_TASKS, SMALL_ENTRIES } from "@/features/dashboard/sample";
import { withLeaves } from "@/features/dashboard/leave";
import { EMPLOYEES } from "@/features/employees/sample";
import { NOW, SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function DashboardPage() {
  return (
    <div className="h-dvh">
      <DashboardScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        date={TODAY}
        today={TODAY}
        now={NOW}
        tasks={HR_TASKS}
        entries={withLeaves(SMALL_ENTRIES, EMPLOYEES, TODAY)}
      />
    </div>
  );
}
