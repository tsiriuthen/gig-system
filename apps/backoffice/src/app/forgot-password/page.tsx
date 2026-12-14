"use client";

import { useState } from "react";
import { post } from "@/features/api/client";
import { ForgotPasswordScreen } from "@/features/auth/ForgotPasswordScreen";

export default function ForgotPasswordPage() {
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  return (
    <ForgotPasswordScreen
      submitting={submitting}
      sent={sent}
      networkError={networkError}
      onSubmit={async (email) => {
        setSubmitting(true);
        setNetworkError(false);
        try {
          // The API answers the same whether or not the email has an account.
          await post("/api/backoffice/auth/password-reset/", { email });
          setSent(true);
        } catch {
          setNetworkError(true);
        } finally {
          setSubmitting(false);
        }
      }}
    />
  );
}
