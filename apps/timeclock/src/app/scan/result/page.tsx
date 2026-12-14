"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { readScan } from "@/features/clock/lastScan";
import { ScanResultScreen } from "@/features/clock/ScanResultScreen";

const AUTO_RETURN = 3;
const never = () => () => {};

export default function ScanResultPage() {
  const router = useRouter();
  // sessionStorage is read in the browser only; the JSON text keeps the snapshot stable.
  const raw = useSyncExternalStore(never, () => JSON.stringify(readScan() ?? null), () => "pending");
  const result = raw === "pending" ? undefined : JSON.parse(raw) as ReturnType<typeof readScan> | null;
  const [left, setLeft] = useState(AUTO_RETURN);
  const ok = result && (result.kind === "success" || result.kind === "site_switch" || result.kind === "duplicate");

  useEffect(() => {
    if (result === null) router.replace("/");
  }, [result, router]);
  useEffect(() => {
    if (!ok) return;
    if (left <= 0) {
      router.push("/");
      return;
    }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [ok, left, router]);
  if (!result) return null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col [&>*]:flex-1">
      <ScanResultScreen result={result} autoReturnSeconds={ok ? left : undefined} />
    </div>
  );
}
