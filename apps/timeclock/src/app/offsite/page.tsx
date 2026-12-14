"use client";

import { useEffect, useState } from "react";
import { sendOffsite } from "@/features/clock/api";
import { OffsiteScreen, type LocationState, type OffsiteResult } from "@/features/clock/OffsiteScreen";
import { useClock } from "@/features/clock/useClock";
import { useEmployee } from "@/features/session/session";

// The location goes with the request as evidence when the phone gives it; without it the request still goes (R6-Q2).
export default function OffsitePage() {
  const employee = useEmployee();
  const { clock } = useClock(!!employee);
  const [location, setLocation] = useState<LocationState>({ state: "locating" });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<OffsiteResult | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      const t = setTimeout(() => setLocation({ state: "unavailable" }));
      return () => clearTimeout(t);
    }
    navigator.geolocation.getCurrentPosition(
      (p) => setLocation({ state: "located", lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      (e) => setLocation({ state: e.code === e.PERMISSION_DENIED ? "denied" : "unavailable" }),
      { timeout: 10_000 },
    );
  }, []);
  if (!employee || !clock) return null;

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <OffsiteScreen
        sites={clock.sites}
        defaultSiteId={clock.sites.length === 1 ? clock.sites[0].id : undefined}
        defaultAction={clock.status === "off_duty" ? "clock_in" : "clock_out"}
        location={location}
        submitting={submitting}
        result={result}
        onSubmit={async (v) => {
          setSubmitting(true);
          setResult(await sendOffsite({ ...v, location: location.state === "located" ? location : undefined }));
          setSubmitting(false);
        }}
      />
    </div>
  );
}
