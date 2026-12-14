"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoginScreen, type LoginError } from "@/features/auth/LoginScreen";
import { DEMO_USERS, signIn } from "@/features/demo/session";
import { roleLabel } from "@/features/shell/nav";

// Demo until the API is wired up: any active sample user signs in with any password.
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);

  return (
    <div className="relative min-h-dvh">
      <LoginScreen
        key={email}
        defaultEmail={email}
        defaultPassword={email ? "demo1234" : ""}
        submitting={submitting}
        error={error}
        onSubmit={({ email: e }) => {
          setSubmitting(true);
          setError(null);
          setTimeout(() => {
            setSubmitting(false);
            const r = signIn(e);
            if (r === "ok") router.push("/");
            else setError(r === "disabled" ? { kind: "disabled" } : { kind: "invalid_credentials" });
          }, 500);
        }}
      />
      <aside className="absolute right-4 top-4 w-72 rounded-box border border-dashed border-base-300 bg-base-100/80 px-4 py-3 text-sm">
        <p className="font-medium">บัญชีทดลอง <span className="font-normal text-muted">(กดเพื่อกรอกให้ รหัสผ่านอะไรก็ได้)</span></p>
        <ul className="mt-2 flex flex-col items-start gap-1.5">
          {DEMO_USERS.map((u) => (
            <li key={u.code}>
              <button type="button" className="btn btn-xs" onClick={() => { setError(null); setEmail(u.email); }}>
                {u.name} · {roleLabel[u.role]}
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
