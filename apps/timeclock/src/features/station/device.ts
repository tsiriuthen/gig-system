"use client";

import { useSyncExternalStore } from "react";
import { ApiError, get, post } from "../api/client";

/**
 * This computer as a Station (timeclock/auth.md, backoffice/stations.md). The API keeps it
 * registered with its own HttpOnly cookie; this module only asks whether it is one.
 */
export interface StationInfo {
  site: { id: string; name: string };
  name: string;
}

export type DeviceState =
  | { status: "loading" }
  | { status: "not_registered" }
  | { status: "revoked"; station?: StationInfo }
  | { status: "ready"; station: StationInfo }
  /** Could not ask the API; the page keeps trying. */
  | { status: "unreachable"; station?: StationInfo };

let state: DeviceState = { status: "loading" };
let asked = false;
const listeners = new Set<() => void>();

function set(next: DeviceState) {
  state = next;
  listeners.forEach((l) => l());
}

const known = () => ("station" in state ? state.station : undefined);

/** Asks the API which station this is; called on load and while the API cannot be reached. */
export async function checkDevice() {
  try {
    set({ status: "ready", station: await get<StationInfo>("/api/timeclock/station/me/") });
  } catch (e) {
    if (e instanceof ApiError && e.code === "not_registered") set({ status: "not_registered" });
    else if (e instanceof ApiError && e.code === "revoked") set({ status: "revoked", station: known() });
    else set({ status: "unreachable", station: known() });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!asked) {
    asked = true;
    checkDevice();
  }
  return () => { listeners.delete(listener); };
}

const LOADING: DeviceState = { status: "loading" };

export function useDevice(): DeviceState {
  return useSyncExternalStore(subscribe, () => state, () => LOADING);
}

export type SetupError = "invalid_code" | "expired_code" | "rate_limited" | "network";

/** Registers this computer with the code from backoffice. */
export async function registerDevice(code: string): Promise<StationInfo | SetupError> {
  try {
    const station = await post<StationInfo>("/api/timeclock/station/register/", { code });
    asked = true;
    set({ status: "ready", station });
    return station;
  } catch (e) {
    if (!(e instanceof ApiError) || e.status === 0) return "network";
    if (e.code === "expired") return "expired_code";
    if (e.status === 429) return "rate_limited";
    return "invalid_code";
  }
}

export interface Qr {
  token: string;
  /** Epoch ms when it stops working. */
  expiresAt: number;
  lifetime: number;
}

/** A fresh QR; also the station's signal to backoffice. Undefined when the API cannot be reached. */
export async function fetchQr(): Promise<Qr | undefined> {
  try {
    const r = await get<{ token: string; expires_in: number }>("/api/timeclock/station/qr/");
    return { token: r.token, expiresAt: Date.now() + r.expires_in * 1000, lifetime: r.expires_in };
  } catch (e) {
    if (e instanceof ApiError && (e.code === "revoked" || e.code === "not_registered")) await checkDevice();
    return undefined;
  }
}
