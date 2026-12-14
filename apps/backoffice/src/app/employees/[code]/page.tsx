import { EmployeeDetailScreen } from "@/features/employees/EmployeeDetailScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { SITE_MANAGERS } from "@/features/applicants/sample";
import { MASTER_POSITIONS, SITE_RATES } from "@/features/settings/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up: every sample employee is built ahead of time.
export function generateStaticParams() {
  return EMPLOYEES.map((e) => ({ code: e.code }));
}

export default async function EmployeePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <div className="h-dvh">
      <EmployeeDetailScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        today={TODAY}
        employee={EMPLOYEES.find((e) => e.code === decodeURIComponent(code))}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
