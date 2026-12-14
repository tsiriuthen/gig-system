"use client";

import { useState } from "react";
import { StationSetupScreen, type StationSetupError } from "@/features/station/StationSetupScreen";
import { registerDevice } from "@/features/station/device";

// The code comes from HR in backoffice (/stations): 8 characters, once, within 24 hours.
export default function StationSetupPage() {
  const [siteName, setSiteName] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<StationSetupError | null>(null);
  return (
    <div className="h-dvh">
      <StationSetupScreen
        status={siteName ? "success" : "ready"}
        siteName={siteName}
        submitting={submitting}
        error={error}
        onSubmit={async (code) => {
          setSubmitting(true);
          setError(null);
          const r = await registerDevice(code);
          setSubmitting(false);
          if (typeof r === "string") setError(r);
          else setSiteName(r.site.name);
        }}
      />
    </div>
  );
}
