import { TimeEntriesScreen } from "@/features/time-entries/TimeEntriesScreen";
import { LATE_THRESHOLDS, LOCKED_MONTHS, TIME_ENTRIES } from "@/features/time-entries/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up.
export default function TimeEntriesPage() {
  return (
    <div className="h-dvh">
      <TimeEntriesScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        today={TODAY}
        entries={TIME_ENTRIES}
        lateThresholds={LATE_THRESHOLDS}
        lockedMonths={LOCKED_MONTHS}
      />
    </div>
  );
}
