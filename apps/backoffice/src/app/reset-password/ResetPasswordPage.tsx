"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, get, post } from "@/features/api/client";
import { ResetPasswordScreen, type ResetPasswordState } from "@/features/auth/ResetPasswordScreen";

const BASE = "/api/backoffice/auth/password-reset";

export function ResetPasswordPage() {
  const token = useSearchParams().get("token") ?? "";
  // null while asking the API whether the link still works.
  const [state, setState] = useState<ResetPasswordState | null>(token ? null : "link_expired");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    get(`${BASE}/check/`, { token }).then(
      () => setState("form"),
      // Offline: show the form anyway; sending it says whether the link works.
      (e) => setState(e instanceof ApiError && e.status === 410 ? "link_expired" : "form"),
    );
  }, [token]);

  if (!state) return null;
  return (
    <ResetPasswordScreen
      state={state}
      submitting={submitting}
      networkError={error === "network"}
      error={error && error !== "network" ? error : undefined}
      onSubmit={async (password) => {
        setSubmitting(true);
        setError("");
        try {
          await post(`${BASE}/confirm/`, { token, password });
          setState("done");
        } catch (e) {
          if (e instanceof ApiError && e.status === 410) setState("link_expired");
          else if (e instanceof ApiError && Array.isArray(e.body.password)) setError(`รหัสผ่านต้อง${(e.body.password as string[]).join(" และ")}`);
          else setError("network");
        } finally {
          setSubmitting(false);
        }
      }}
    />
  );
}
