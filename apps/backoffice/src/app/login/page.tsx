"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoginScreen, type LoginError } from "@/features/auth/LoginScreen";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/features/session/demoAccounts";
import { signIn, useSessionExpired } from "@/features/session/session";
import { roleLabel } from "@/features/shell/nav";

export default function LoginPage() {
  const router = useRouter();
  const expired = useSessionExpired();
  const [email, setEmail] = useState("");
  // Counts demo-account clicks, so picking the same account again fills it in afresh.
  const [fills, setFills] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);

  return (
    <div className="relative min-h-dvh">
      <LoginScreen
        key={fills}
        defaultEmail={email}
        defaultPassword={email ? DEMO_PASSWORD : ""}
        submitting={submitting}
        error={error}
        sessionExpired={expired}
        onSubmit={async ({ email: e, password }) => {
          setSubmitting(true);
          setError(null);
          const result = await signIn(e, password);
          setSubmitting(false);
          if (result) setError(result);
          else router.push("/");
        }}
      />
      {process.env.NODE_ENV === "development" && (
        <aside className="absolute right-4 top-4 w-72 rounded-box border border-dashed border-base-300 bg-base-100/80 px-4 py-3 text-sm">
          <p className="font-medium">บัญชีทดลอง <span className="font-normal text-muted">(จาก seed_backoffice กดเพื่อกรอกให้)</span></p>
          <ul className="mt-2 flex flex-col items-start gap-1.5">
            {DEMO_ACCOUNTS.map((u) => (
              <li key={u.email}>
                <button type="button" className="btn btn-xs" onClick={() => { setError(null); setEmail(u.email); setFills((n) => n + 1); }}>
                  {u.name} · {roleLabel[u.role]}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
