"use client";

import { useCallback, useEffect, useState } from "react";
import type { Notice } from "./actions";

const TONE = { success: "alert-success", warning: "alert-warning", error: "alert-error" } as const;

/** Bottom-left message after an action (applicants.md). */
export function NoticeToast({ notice }: { notice?: Notice | null }) {
  if (!notice) return null;
  return (
    <div className="toast toast-start absolute z-50">
      <div role={notice.tone === "error" ? "alert" : "status"} className={`alert ${TONE[notice.tone]} max-w-md text-sm whitespace-normal shadow-lg`}>{notice.text}</div>
    </div>
  );
}

/** A notice that clears itself; errors stay a little longer to be read. */
export function useNotice(initial: Notice | null = null) {
  const [notice, setNotice] = useState<Notice | null>(initial);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), notice.tone === "success" ? 4000 : 8000);
    return () => clearTimeout(t);
  }, [notice]);
  return [notice, useCallback((n: Notice | null) => setNotice(n), [])] as const;
}
