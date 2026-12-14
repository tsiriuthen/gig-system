"use client";

import { useState } from "react";
import { ResetPasswordScreen, type ResetPasswordState } from "@/features/auth/ResetPasswordScreen";

// Demo of the link in the reset email: setting a password shows the "done" state.
export default function ResetPasswordPage() {
  const [state, setState] = useState<ResetPasswordState>("form");
  const [submitting, setSubmitting] = useState(false);
  return (
    <ResetPasswordScreen
      state={state}
      submitting={submitting}
      onSubmit={() => {
        setSubmitting(true);
        setTimeout(() => { setSubmitting(false); setState("done"); }, 500);
      }}
    />
  );
}
