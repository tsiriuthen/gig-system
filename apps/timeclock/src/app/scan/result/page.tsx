"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ScanResultScreen } from "@/features/clock/ScanResultScreen";
import { useDemo } from "@/features/demo/store";

const AUTO_RETURN = 3;

export default function ScanResultPage() {
  const s = useDemo();
  const router = useRouter();
  const [left, setLeft] = useState(AUTO_RETURN);
  const result = s?.lastScan;
  const ok = result && (result.kind === "success" || result.kind === "site_switch" || result.kind === "duplicate");

  useEffect(() => {
    if (s && !result) router.replace("/");
  }, [s, result, router]);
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
