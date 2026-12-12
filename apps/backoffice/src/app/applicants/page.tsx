import { ApplicantsScreen } from "@/features/applicants/ApplicantsScreen";
import { APPLICANTS, POSITIONS, RATES, SITE_MANAGERS } from "@/features/applicants/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function ApplicantsPage() {
  return (
    <div className="h-dvh">
      <ApplicantsScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        today={TODAY}
        applicants={APPLICANTS}
        positions={POSITIONS}
        rates={RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
