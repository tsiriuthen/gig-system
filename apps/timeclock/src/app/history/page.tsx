"use client";

import { useState } from "react";
import { HistoryScreen } from "@/features/clock/HistoryScreen";
import { HISTORY_DAYS, HISTORY_MONTHS, TOTALS } from "@/features/demo/sample";
import { useEmployee } from "@/features/session/session";

const MONTH_TEXT: Record<string, string> = { "2026-12": "ธ.ค.", "2026-11": "พ.ย." };

export default function HistoryPage() {
  const employee = useEmployee();
  const [month, setMonth] = useState(HISTORY_MONTHS[0].value);
  const [loading, setLoading] = useState(false);
  if (!employee) return null;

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
