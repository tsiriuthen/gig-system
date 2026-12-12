import { StationsScreen } from "@/features/stations/StationsScreen";
import { NOW_AT, STATIONS } from "@/features/stations/sample";
import { SITE_INFOS } from "@/features/sites/sample";
import { SITES } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function StationsPage() {
  return (
    <div className="h-dvh">
      <StationsScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        now={NOW_AT}
        siteInfos={SITE_INFOS}
        stations={STATIONS}
        setupUrl="timeclock.example.com/station/setup"
      />
    </div>
  );
}
