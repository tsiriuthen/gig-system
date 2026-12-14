import { Suspense } from "react";
import { EMPLOYEES } from "@/features/employees/sample";
import { EmployeePage } from "./EmployeePage";

// Sample data until the API is wired up: every sample employee is built ahead of time.
export function generateStaticParams() {
  return EMPLOYEES.map((e) => ({ code: e.code }));
}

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
