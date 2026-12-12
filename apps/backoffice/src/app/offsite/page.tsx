import { OffsiteScreen } from "@/features/offsite/OffsiteScreen";
import { OFFSITE_REQUESTS, SITE_LOCATIONS } from "@/features/offsite/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function OffsitePage() {
  return (
    <div className="h-dvh">
      <OffsiteScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        today={TODAY}
        requests={OFFSITE_REQUESTS}
        siteLocations={SITE_LOCATIONS}
      />
    </div>
  );
}
