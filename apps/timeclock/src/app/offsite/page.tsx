"use client";

import { useEffect, useState } from "react";
import { OffsiteScreen, type LocationState, type OffsiteResult } from "@/features/clock/OffsiteScreen";
import { SAMPLE_LOCATION, SITES } from "@/features/demo/sample";
import { useClock } from "@/features/clock/useClock";
import { useEmployee } from "@/features/session/session";

let requestNo = 87;

// Sending is still the demo until offsite requests reach the API. Asks the browser for the location; when it can't tell (no GPS), uses a sample point.
export default function OffsitePage() {
  const employee = useEmployee();
  const { clock } = useClock(!!employee);
  const [location, setLocation] = useState<LocationState>({ state: "locating" });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<OffsiteResult | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      const t = setTimeout(() => setLocation(SAMPLE_LOCATION));
      return () => clearTimeout(t);
    }
    navigator.geolocation.getCurrentPosition(
      (p) => setLocation({ state: "located", lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      (e) => setLocation(e.code === e.PERMISSION_DENIED ? { state: "denied" } : SAMPLE_LOCATION),
      { timeout: 5000 },
    );
  }, []);
  if (!employee) return null;

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <OffsiteScreen
        sites={SITES}
        defaultAction={!clock || clock.status === "off_duty" ? "clock_in" : "clock_out"}
        location={location}
        submitting={submitting}
        result={result}
        onSubmit={() => {
          setSubmitting(true);
          setTimeout(() => {
            setSubmitting(false);
            setResult({ kind: "success", requestNo: `OS-2569-${String(++requestNo).padStart(4, "0")}` });
          }, 700);
        }}
      />
    </div>
  );
}
