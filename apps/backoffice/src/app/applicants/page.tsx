import { ApplicantsScreen } from "@/features/applicants/ApplicantsScreen";
import { APPLICANTS, SITE_MANAGERS } from "@/features/applicants/sample";
import { MASTER_POSITIONS, SITE_RATES } from "@/features/settings/sample";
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
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
