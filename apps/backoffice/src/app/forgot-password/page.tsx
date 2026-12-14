"use client";

import { useState } from "react";
import { ForgotPasswordScreen } from "@/features/auth/ForgotPasswordScreen";

// Demo: no email is sent; the page shows the "sent" state.
export default function ForgotPasswordPage() {
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  return (
    <ForgotPasswordScreen
      submitting={submitting}
      sent={sent}
      onSubmit={() => {
        setSubmitting(true);
        setTimeout(() => { setSubmitting(false); setSent(true); }, 500);
      }}
    />
  );
}
