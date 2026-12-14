"use client";

import { useCallback, useEffect, useState } from "react";
import { loadNow, type ClockNow } from "./api";

/** The employee's clock from the API; asks again when the page comes back into view. */
export function useClock(signedIn: boolean) {
  const [clock, setClock] = useState<ClockNow>();
  const [failed, setFailed] = useState(false);

  const reload = useCallback(() => {
    loadNow().then((c) => { setClock(c); setFailed(false); }, () => setFailed(true));
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let stop = false;
    const load = () => loadNow().then((c) => { if (!stop) { setClock(c); setFailed(false); } }, () => { if (!stop) setFailed(true); });
    load();
    const onShow = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { stop = true; document.removeEventListener("visibilitychange", onShow); };
  }, [signedIn]);

  return { clock, setClock, failed, reload };
}
