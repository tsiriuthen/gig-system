"use client";

import { useState } from "react";
import { ActivateScreen, type ActivateStatus } from "@/features/auth/ActivateScreen";
import { EMPLOYEE } from "@/features/demo/sample";
import { update } from "@/features/demo/store";

// Demo of the set-PIN link HR sends (/activate). Setting a PIN signs the person in.
export default function ActivatePage() {
  const [status, setStatus] = useState<ActivateStatus>("ready");
  const [submitting, setSubmitting] = useState(false);
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <ActivateScreen
        status={status}
        employee={EMPLOYEE}
        submitting={submitting}
        onSubmit={() => {
          setSubmitting(true);
          setTimeout(() => {
            setSubmitting(false);
            update({ signedIn: true });
            setStatus("success");
          }, 600);
        }}
      />
    </div>
  );
}
