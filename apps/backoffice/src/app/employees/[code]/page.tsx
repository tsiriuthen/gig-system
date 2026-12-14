import { Suspense } from "react";
import { EmployeePage } from "./EmployeePage";

async function Employee({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <EmployeePage code={decodeURIComponent(code)} />;
}

// The page shell renders at once; the code from the URL is read inside Suspense.
export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={null}>
      <Employee params={params} />
    </Suspense>
  );
}
