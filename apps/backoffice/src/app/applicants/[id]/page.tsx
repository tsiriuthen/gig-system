import { Suspense } from "react";
import { APPLICANTS } from "@/features/applicants/sample";
import { ApplicantPage } from "./ApplicantPage";

// Sample data until the API is wired up: every sample application is built ahead of time.
export function generateStaticParams() {
  return APPLICANTS.map((a) => ({ id: a.id }));
}

async function Applicant({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ApplicantPage id={id} />;
}

// The page shell renders at once; the id from the URL is read inside Suspense.
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Applicant params={params} />
    </Suspense>
  );
}
