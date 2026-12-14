import { EmployeesScreen } from "@/features/employees/EmployeesScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { SITE_MANAGERS } from "@/features/applicants/sample";
import { MASTER_POSITIONS, SITE_RATES } from "@/features/settings/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function EmployeesPage() {
  return (
    <div className="h-dvh">
      <EmployeesScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        today={TODAY}
        employees={EMPLOYEES}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
