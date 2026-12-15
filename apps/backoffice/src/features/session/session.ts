"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ApiError, forgetCsrfToken, get, onUnauthorized, post } from "../api/client";
import type { Site, SiteSelection } from "../shell/AppShell";
import { NAV_ITEMS, type NavKey, type Role } from "../shell/nav";

/** The signed-in user, from GET /api/backoffice/auth/me/. */
export interface Me {
  code: string;
  name: string;
  email: string;
  role: Role;
  /** Every site for HR and admins, the managed ones for a site manager. */
  sites: Site[];
}

type State =
  | { status: "loading" }
  | { status: "signed_out"; expired: boolean }
  | { status: "signed_in"; me: Me; siteId: SiteSelection; badges: Badges };

type Badges = Partial<Record<NavKey, number>>;

let state: State = { status: "loading" };
let started = false;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

const siteKey = (code: string) => `gig-backoffice-site:${code}`;

function signedIn(me: Me) {
  // The top-bar site is remembered per user. A manager always works in one of their sites.
  const saved = localStorage.getItem(siteKey(me.code));
  const valid = saved === "all" ? me.role !== "manager" : me.sites.some((s) => s.id === saved);
  const siteId = valid ? saved! : me.role === "manager" ? me.sites[0]?.id ?? "all" : "all";
  set({ status: "signed_in", me, siteId, badges: state.status === "signed_in" ? state.badges : {} });
  void refreshBadges();
}

async function load() {
  try {
    signedIn(await get<Me>("/api/backoffice/auth/me/"));
  } catch (e) {
    // 401: not signed in. Anything else (API down): treat as signed out too; the login page says why.
    if (state.status === "loading") set({ status: "signed_out", expired: false });
    if (!(e instanceof ApiError)) throw e;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    onUnauthorized(() => {
      if (state.status === "signed_in") set({ status: "signed_out", expired: true });
    });
    void load();
  }
  return () => { listeners.delete(listener); };
}

const read = () => state;
const LOADING: State = { status: "loading" };

/** Where each menu's number comes from: what waits for this user (C3). */
const SUMMARIES: Partial<Record<NavKey, string>> = {
  applicants: "/api/backoffice/applications/summary/",
  employees: "/api/backoffice/employees/summary/",
  offsite: "/api/backoffice/offsite/summary/",
  "time-entries": "/api/backoffice/time-entries/summary/",
  payroll: "/api/backoffice/payroll/summary/",
};

/** The numbers on the menu. Call again after an action changes one. */
export async function refreshBadges() {
  const keys = Object.keys(SUMMARIES) as NavKey[];
  const answers = await Promise.allSettled(keys.map((k) => get<{ waiting: number }>(SUMMARIES[k]!)));
  if (state.status !== "signed_in") return;
  const badges = { ...state.badges };
  // A badge is a hint: one that fails keeps its old number.
  answers.forEach((a, i) => { if (a.status === "fulfilled") badges[keys[i]] = a.value.waiting; });
  set({ ...state, badges });
}

export type SignInError =
  | { kind: "invalid_credentials"; attemptsLeft?: number }
  | { kind: "locked"; minutesLeft: number }
  | { kind: "disabled" }
  | { kind: "network" };

export async function signIn(email: string, password: string): Promise<SignInError | null> {
  try {
    const me = await post<Me>("/api/backoffice/auth/login/", { email, password });
    forgetCsrfToken();
    started = true;
    signedIn(me);
    return null;
  } catch (e) {
    if (!(e instanceof ApiError) || e.status === 0) return { kind: "network" };
    const body = e.body as { attempts_left?: number | null; minutes_left?: number };
    if (e.code === "locked") return { kind: "locked", minutesLeft: body.minutes_left ?? 15 };
    if (e.code === "disabled") return { kind: "disabled" };
    if (e.code === "invalid_credentials") return { kind: "invalid_credentials", attemptsLeft: body.attempts_left ?? undefined };
    return { kind: "network" };
  }
}

export async function signOut() {
  try {
    await post("/api/backoffice/auth/logout/");
  } finally {
    forgetCsrfToken();
    set({ status: "signed_out", expired: false });
  }
}

/** Whether the login page was reached because the session ran out. */
export function useSessionExpired() {
  const s = useSyncExternalStore(subscribe, read, () => LOADING);
  return s.status === "signed_out" && s.expired;
}

export interface Shell {
  /** Employee code of the signed-in user. */
  me: string;
  /** Spread onto the screen: what its AppShell needs. */
  props: {
    role: Role;
    userName: string;
    sites: Site[];
    siteId: SiteSelection;
    badges: Partial<Record<NavKey, number>>;
    onSiteChange: (siteId: SiteSelection) => void;
    onSignOut: () => void;
  };
}

/**
 * Props every signed-in screen passes to AppShell. Sends people who are not signed in to the
 * login page, and people whose role does not have this menu to the dashboard.
 */
export function useShell(nav: NavKey): Shell | null {
  const s = useSyncExternalStore(subscribe, read, () => LOADING);
  const router = useRouter();
  const allowed = s.status === "signed_in" && !!NAV_ITEMS.find((n) => n.key === nav)?.roles.includes(s.me.role);

  useEffect(() => {
    if (s.status === "signed_out") router.replace("/login");
    else if (s.status === "signed_in" && !allowed) router.replace("/");
  }, [s.status, allowed, router]);

  const shell = toShell(s, router);
  return allowed ? shell : null;
}

/** The signed-in user's shell without any redirect, e.g. for the loading screen. null when nobody is signed in yet. */
export function useSignedInShell(): Shell | null {
  const s = useSyncExternalStore(subscribe, read, () => LOADING);
  return toShell(s, useRouter());
}

function toShell(s: State, router: ReturnType<typeof useRouter>): Shell | null {
  if (s.status !== "signed_in") return null;
  const { me, siteId, badges } = s;
  return {
    me: me.code,
    props: {
      role: me.role,
      userName: me.name,
      sites: me.sites,
      siteId,
      badges,
      onSiteChange: (next) => {
        localStorage.setItem(siteKey(me.code), next);
        if (state.status === "signed_in") set({ ...state, siteId: next });
      },
      onSignOut: () => { void signOut().then(() => router.push("/login")); },
    },
  };
}
