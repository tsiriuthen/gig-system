"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ActivateScreen, type ActivateStatus } from "@/features/auth/ActivateScreen";
import { activate, checkLink } from "@/features/session/session";

// The set-PIN link from the email sent when a site manager approves the hire (/activate?token=…).
export function ActivatePage() {
  const token = useSearchParams().get("token") ?? "";
  // null while asking the API whether the link still works.
  const [status, setStatus] = useState<ActivateStatus | null>(token ? null : "invalid");
  const [employee, setEmployee] = useState<{ name: string; maskedPhone: string }>();
  const [submitting, setSubmitting] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [pinError, setPinError] = useState<string>();

  useEffect(() => {
    if (!token) return;
    checkLink(token).then((r) => {
      if (r === null) {
        // Offline: show the form anyway; sending it says whether the link works.
        setStatus("ready");
        setNetworkError(true);
      } else if (typeof r === "string") {
        setStatus(r);
      } else {
        setEmployee(r);
        setStatus("ready");
      }
    });
  }, [token]);

  if (!status) return null;
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <ActivateScreen
        status={status}
        employee={employee}
        submitting={submitting}
        networkError={networkError}
        pinError={pinError}
        onSubmit={async (pin) => {
          setSubmitting(true);
          setNetworkError(false);
          setPinError(undefined);
          const result = await activate(token, pin);
          setSubmitting(false);
          if (result.ok) setStatus("success");
          else if (result.problem === "network") setNetworkError(true);
          else if (result.problem === "weak_pin") setPinError(result.message ?? "ตั้ง PIN นี้ไม่ได้ ลองใช้ PIN อื่น");
          else setStatus(result.problem);
        }}
      />
    </div>
  );
}
