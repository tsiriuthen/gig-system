"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HistoryScreen } from "@/features/clock/HistoryScreen";
import { HISTORY_DAYS, HISTORY_MONTHS, TOTALS } from "@/features/demo/sample";
import { useDemo } from "@/features/demo/store";

const MONTH_TEXT: Record<string, string> = { "2026-12": "ธ.ค.", "2026-11": "พ.ย." };

export default function HistoryPage() {
  const s = useDemo();
  const router = useRouter();
  const [month, setMonth] = useState(HISTORY_MONTHS[0].value);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (s && !s.signedIn) router.replace("/login");
  }, [s, router]);
  if (!s?.signedIn) return null;

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <HistoryScreen
        months={HISTORY_MONTHS}
        month={month}
        totals={TOTALS}
        days={HISTORY_DAYS.filter((d) => d.date.endsWith(MONTH_TEXT[month]))}
        loading={loading}
        onMonthChange={(m) => {
          setMonth(m);
          setLoading(true);
          setTimeout(() => setLoading(false), 500);
        }}
      />
    </div>
  );
}
