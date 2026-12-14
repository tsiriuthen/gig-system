"use client";

import type { ScanResult } from "./ScanResultScreen";

// The scan page hands its result to /scan/result. Kept for this tab only, so a reload still shows it.
const KEY = "gig-timeclock-last-scan";

export function saveScan(result: ScanResult) {
  sessionStorage.setItem(KEY, JSON.stringify(result));
}

export function readScan(): ScanResult | undefined {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ScanResult) : undefined;
  } catch {
    return undefined;
  }
}

/** In development, /station puts its latest QR here so a scan can be tried without a camera. */
export const DEV_QR_KEY = "gig-dev-station-qr";
export const devScanning = process.env.NODE_ENV === "development";
