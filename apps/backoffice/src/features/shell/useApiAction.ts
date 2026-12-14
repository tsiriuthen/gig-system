"use client";

import { useEffect, useState } from "react";

/**
 * Waiting for the API after a button: `busy` while it runs, and the error message when it fails
 * (cleared after a few seconds). `track` resolves with the result, or undefined when it failed.
 */
export function useApiAction(initialError = "") {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(initialError);

  useEffect(() => {
    if (!failure) return;
    const t = setTimeout(() => setFailure(""), 6000);
    return () => clearTimeout(t);
  }, [failure]);

  async function track<T>(pending: Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setFailure("");
    try {
      return await pending;
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  return { busy, failure, track };
}
