"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ApiError, forgetCsrfToken, get, onUnauthorized, post } from "../api/client";

/** The signed-in employee, from GET /api/timeclock/auth/me/. */
export interface Employee {
  code: string;
  name: string;
  nickname: string;
  phone: string;
  site: { id: string; name: string };
  position: { id: string; name: string };
}

type State =
  | { status: "loading" }
  | { status: "signed_out" }
  | { status: "signed_in"; employee: Employee };

let state: State = { status: "loading" };
let started = false;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    onUnauthorized(() => set({ status: "signed_out" }));
    get<Employee>("/api/timeclock/auth/me/").then(
      (employee) => set({ status: "signed_in", employee }),
      () => { if (state.status === "loading") set({ status: "signed_out" }); },
    );
  }
  return () => { listeners.delete(listener); };
}

const read = () => state;
const LOADING: State = { status: "loading" };

function signedIn(employee: Employee) {
  // A new sign-in gets a new CSRF token from Django.
  forgetCsrfToken();
  started = true;
  set({ status: "signed_in", employee });
}

export type SignInError =
  | { kind: "invalid_credentials"; attemptsLeft?: number }
  | { kind: "locked"; minutesLeft: number }
  | { kind: "rate_limited" }
  | { kind: "network" };

export async function signIn(phone: string, pin: string, remember: boolean): Promise<SignInError | null> {
  try {
    signedIn(await post<Employee>("/api/timeclock/auth/login/", { phone, pin, remember }));
    return null;
  } catch (e) {
    if (!(e instanceof ApiError) || e.status === 0) return { kind: "network" };
    const body = e.body as { attempts_left?: number | null; minutes_left?: number };
    if (e.code === "locked") return { kind: "locked", minutesLeft: body.minutes_left ?? 15 };
    if (e.code === "invalid_credentials") return { kind: "invalid_credentials", attemptsLeft: body.attempts_left ?? undefined };
    if (e.status === 429) return { kind: "rate_limited" };
    return { kind: "network" };
  }
}

/** Whose PIN link this is. "expired", "used" or "invalid" when it cannot be used; null when offline. */
export async function checkLink(token: string): Promise<{ name: string; maskedPhone: string } | LinkProblem | null> {
  try {
    const r = await get<{ name: string; masked_phone: string }>("/api/timeclock/auth/activate/check/", { token });
    return { name: r.name, maskedPhone: r.masked_phone };
  } catch (e) {
    return e instanceof ApiError && e.status === 410 ? linkProblem(e) : null;
  }
}

export type LinkProblem = "expired" | "used" | "invalid";
const linkProblem = (e: ApiError): LinkProblem => (e.code === "expired" || e.code === "used" ? e.code : "invalid");

export type ActivateResult = { ok: true } | { ok: false; problem: LinkProblem | "weak_pin" | "network"; message?: string };

/** Sets the PIN from the link; the API signs the employee in on this device. */
export async function activate(token: string, pin: string): Promise<ActivateResult> {
  try {
    signedIn(await post<Employee>("/api/timeclock/auth/activate/", { token, pin, remember: true }));
    return { ok: true };
  } catch (e) {
    if (e instanceof ApiError && e.status === 410) return { ok: false, problem: linkProblem(e) };
    if (e instanceof ApiError && e.status === 400) {
      const pinErrors = e.body.pin;
      return { ok: false, problem: "weak_pin", message: Array.isArray(pinErrors) ? String(pinErrors[0]) : undefined };
    }
    return { ok: false, problem: "network" };
  }
}

/** The signed-in employee, or undefined while finding out. Sends people who are not signed in to /login. */
export function useEmployee(): Employee | undefined {
  const s = useSyncExternalStore(subscribe, read, () => LOADING);
  const router = useRouter();
  useEffect(() => {
    if (s.status === "signed_out") router.replace("/login");
  }, [s.status, router]);
  return s.status === "signed_in" ? s.employee : undefined;
}
