"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoginScreen, type LoginError } from "@/features/auth/LoginScreen";
import { signIn } from "@/features/session/session";

export default function LoginPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <LoginScreen
        submitting={submitting}
        error={error}
        onSubmit={async ({ phone, pin, remember }) => {
          setSubmitting(true);
          setError(null);
          const result = await signIn(phone, pin, remember);
          setSubmitting(false);
          if (result) setError(result);
          else router.push("/");
        }}
      />
    </div>
  );
}
