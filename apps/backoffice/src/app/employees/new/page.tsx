import { NewEmployeeScreen } from "@/features/employees/NewEmployeeScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { POSITIONS } from "@/features/applicants/sample";
import { SITES } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function NewEmployeePage() {
  return (
    <div className="h-dvh">
      <NewEmployeeScreen role="hr" userName="วรรณา ศรีสุข" sites={SITES} siteId="all" positions={POSITIONS} employees={EMPLOYEES} />
    </div>
  );
}
