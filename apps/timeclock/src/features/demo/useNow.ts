"use client";

import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
};
// Rounded to the second so the snapshot stays the same between ticks.
const read = () => Math.floor(Date.now() / 1000) * 1000;

/** The time now in ms, ticking every second; undefined while prerendering, which must not read the clock. */
export const useNow = (): number | undefined => useSyncExternalStore(subscribe, read, () => undefined);

let offlineSince: number | undefined;
const subscribeOnline = (cb: () => void) => {
  const on = () => { offlineSince = undefined; cb(); };
  const off = () => { offlineSince = Date.now(); cb(); };
  window.addEventListener("online", on);
  window.addEventListener("offline", off);
  return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
};

/** Whether the browser is online, and since when it has been offline. */
export function useOnline() {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  return { online, offlineSince: online ? undefined : offlineSince };
}
