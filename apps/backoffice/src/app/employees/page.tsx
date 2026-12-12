import { EmployeesScreen } from "@/features/employees/EmployeesScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { POSITIONS, RATES, SITE_MANAGERS } from "@/features/applicants/sample";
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
        positions={POSITIONS}
        rates={RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
