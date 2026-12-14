"use client";

import { useSyncExternalStore } from "react";
import type { ClockStatus } from "../clock/HomeScreen";
import type { ScanResult } from "../clock/ScanResultScreen";
import type { StationFeedItem } from "../station/StationScreen";
import { STATION_FEED } from "./sample";

/**
 * What the demo pages remember until the API is wired up: who is signed in, their clock status,
 * the last scan and the station's feed. Kept in localStorage so the phone pages and the station
 * page in another tab of the same browser see the same clock-ins.
 */
export interface DemoState {
  signedIn: boolean;
  status: ClockStatus;
  /** Epoch ms. */
  clockInAt?: number;
  breakAt?: number;
  lastScan?: ScanResult;
  station?: { siteName: string; stationName: string };
  feed: StationFeedItem[];
  /** Epoch ms of the latest feed item added here, to highlight it on the station. */
  lastFeedAt?: number;
  /** Clock status of people who use the station keypad, by 4-digit code. */
  keypad: Record<string, ClockStatus>;
}

const KEY = "gig-timeclock-demo";
const INITIAL: DemoState = { signedIn: false, status: "off_duty", feed: STATION_FEED, keypad: {} };

let cache: DemoState | undefined;
const listeners = new Set<() => void>();

function read(): DemoState {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...INITIAL, ...JSON.parse(raw) } : INITIAL;
  } catch {
    cache = INITIAL;
  }
  return cache!;
}

export function update(change: Partial<DemoState> | ((s: DemoState) => Partial<DemoState>)) {
  const s = read();
  cache = { ...s, ...(typeof change === "function" ? change(s) : change) };
  localStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = undefined;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** undefined while rendering on the server, so pages can wait instead of flashing the wrong state. */
export function useDemo(): DemoState | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}

/** Adds a clock-in or clock-out to the top of the station feed. */
export const addToFeed = (item: Omit<StationFeedItem, "id">) =>
  update((s) => ({ feed: [{ ...item, id: String(Date.now()) }, ...s.feed].slice(0, 20), lastFeedAt: Date.now() }));

