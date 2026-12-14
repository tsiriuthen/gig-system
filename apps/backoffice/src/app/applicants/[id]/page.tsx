import { ApplicantDetailScreen } from "@/features/applicants/ApplicantDetailScreen";
import { APPLICANTS, SITE_MANAGERS } from "@/features/applicants/sample";
import { MASTER_POSITIONS, SITE_RATES } from "@/features/settings/sample";
import { SITES, TODAY } from "@/features/sample-data";

// Sample data until the API is wired up: every sample application is built ahead of time.
export function generateStaticParams() {
  return APPLICANTS.map((a) => ({ id: a.id }));
}

export default async function ApplicantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="h-dvh">
      <ApplicantDetailScreen
        role="hr"
        userName="วรรณา ศรีสุข"
        sites={SITES}
        siteId="all"
        today={TODAY}
        applicant={APPLICANTS.find((a) => a.id === id)}
        positions={MASTER_POSITIONS}
        rates={SITE_RATES}
        managers={SITE_MANAGERS}
      />
    </div>
  );
}
