import { ShiftsScreen } from "@/features/shifts/ShiftsScreen";
import { EMPLOYEES } from "@/features/employees/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function ShiftsPage() {
  return (
    <div className="h-dvh">
      <ShiftsScreen role="hr" userName="วรรณา ศรีสุข" sites={SITES} siteId="all" today={TODAY} employees={EMPLOYEES} />
    </div>
  );
}
