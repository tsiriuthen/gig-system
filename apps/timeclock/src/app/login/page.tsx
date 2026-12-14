"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoginScreen } from "@/features/auth/LoginScreen";
import { update } from "@/features/demo/store";

// Demo: any 10-digit phone and 6-digit PIN signs in, except PIN 000000, which shows the wrong-PIN message.
export default function LoginPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [wrong, setWrong] = useState(0);
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <LoginScreen
        submitting={submitting}
        error={wrong >= 5 ? { kind: "locked", minutesLeft: 15 } : wrong > 0 ? { kind: "invalid_credentials", attemptsLeft: 5 - wrong } : null}
        onSubmit={({ pin }) => {
          setSubmitting(true);
          setTimeout(() => {
            setSubmitting(false);
            if (pin === "000000") return setWrong((n) => n + 1);
            update({ signedIn: true });
            router.push("/");
          }, 600);
        }}
      />
    </div>
  );
}
