"use client";

import { useState } from "react";
import { StationSetupScreen, type StationSetupError } from "@/features/station/StationSetupScreen";
import { STATION } from "@/features/demo/sample";
import { update } from "@/features/demo/store";

// Demo: any 8-character code from HR registers this computer, except one ending in Y, which is shown as wrong.
export default function StationSetupPage() {
  const [status, setStatus] = useState<"ready" | "success">("ready");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<StationSetupError | null>(null);
  return (
    <div className="h-dvh">
      <StationSetupScreen
        status={status}
        siteName={STATION.siteName}
        submitting={submitting}
        error={error}
        onSubmit={(code) => {
          setSubmitting(true);
          setError(null);
          setTimeout(() => {
            setSubmitting(false);
            if (code.toUpperCase().endsWith("Y")) return setError("invalid_code");
            update({ station: STATION });
            setStatus("success");
          }, 700);
        }}
      />
    </div>
  );
}
