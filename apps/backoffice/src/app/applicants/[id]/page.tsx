import { Suspense } from "react";
import { ApplicantPage } from "./ApplicantPage";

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
