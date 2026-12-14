"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ScanScreen, type CameraState } from "@/features/clock/ScanScreen";
import type { ScanResult } from "@/features/clock/ScanResultScreen";
import { EMPLOYEE, LATE_AFTER, SHIFT } from "@/features/demo/sample";
import { addToFeed, update, useDemo, type DemoState } from "@/features/demo/store";
import { hhmm, hours, minutesAfter, thaiDate } from "@/features/demo/time";

/** What a scan at the shift's site records now. */
function scan(s: DemoState): { result: ScanResult; change: Partial<DemoState> } {
  const now = new Date();
  const base = { time: hhmm(now), date: thaiDate(now), siteName: SHIFT.siteName };
  if (s.status === "off_duty") {
    const late = minutesAfter(SHIFT.start, now);
    return {
      result: { kind: "success", action: "clock_in", ...base, shift: `${SHIFT.start} – ${SHIFT.end}`, lateMinutes: late > LATE_AFTER ? late : undefined },
      change: { status: "on_duty", clockInAt: now.getTime(), breakAt: undefined },
    };
  }
  return {
    result: { kind: "success", action: "clock_out", ...base, worked: hours(now.getTime() - (s.clockInAt ?? now.getTime())) },
    change: { status: "off_duty", clockInAt: undefined, breakAt: undefined },
  };
}

// Demo: the camera is not used yet; a button in the viewfinder stands in for scanning the station QR.
export default function ScanPage() {
  const s = useDemo();
  const router = useRouter();
  const [camera, setCamera] = useState<CameraState>("starting");
  useEffect(() => {
    const t = setTimeout(() => setCamera("scanning"), 700);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (s && !s.signedIn) router.replace("/login");
  }, [s, router]);
  if (!s?.signedIn) return null;

  const fake = () => {
    setCamera("sending");
    setTimeout(() => {
      const { result, change } = scan(s);
      update({ ...change, lastScan: result });
      if (result.kind === "success") {
        addToFeed({ name: EMPLOYEE.name, action: result.action, time: result.time, late: !!result.lateMinutes });
      }
      router.push("/scan/result");
    }, 700);
  };

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <ScanScreen
        nextAction={s.status === "off_duty" ? "clock_in" : "clock_out"}
        camera={camera}
        preview={camera === "scanning" ? (
          <div className="absolute inset-0 z-10 flex items-end justify-center pb-4">
            <button type="button" className="btn btn-sm border-white/30 bg-white/15 text-neutral-content" onClick={fake}>
              จำลองการสแกน QR
            </button>
          </div>
        ) : undefined}
      />
    </div>
  );
}
