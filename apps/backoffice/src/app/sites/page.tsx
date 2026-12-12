import { SitesScreen } from "@/features/sites/SitesScreen";
import { MANAGER_CANDIDATES, SITE_INFOS, STATION_COUNTS } from "@/features/sites/sample";
import { EMPLOYEES } from "@/features/employees/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function SitesPage() {
  return (
    <div className="h-dvh">
      <SitesScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        today={TODAY}
        siteInfos={SITE_INFOS}
        employees={EMPLOYEES}
        candidates={MANAGER_CANDIDATES}
        stationCounts={STATION_COUNTS}
      />
    </div>
  );
}
