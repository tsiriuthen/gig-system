"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { USERS } from "../settings/sample";
import type { BackofficeUser } from "../settings/types";
import { SITE_INFOS } from "../sites/sample";
import { SITES } from "../sample-data";
import type { Site, SiteSelection } from "../shell/AppShell";
import { NAV_ITEMS, type NavKey } from "../shell/nav";

/**
 * Who is signed in to the demo, until the API is wired up. Kept in localStorage so every page
 * and tab sees the same user. Any active account in the sample users signs in with any password.
 */
interface Stored {
  code: string;
  siteId: SiteSelection;
}

const KEY = "gig-backoffice-demo";
let cache: Stored | null | undefined;
const listeners = new Set<() => void>();

function read(): Stored | null {
  if (cache !== undefined) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    cache = null;
  }
  return cache ?? null;
}

function write(v: Stored | null) {
  cache = v;
  if (v) localStorage.setItem(KEY, JSON.stringify(v));
  else localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) { cache = undefined; l(); }
  };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}

/** Sites a user works with: managers only their own (sites.md), everyone else all of them. */
export function sitesOf(u: BackofficeUser): Site[] {
  if (u.role !== "manager") return SITES;
  const own = new Set(SITE_INFOS.filter((s) => s.managers.includes(u.code)).map((s) => s.id));
  return SITES.filter((s) => own.has(s.id));
}

/** Accounts that can sign in: set a password and not switched off. */
export const DEMO_USERS = USERS.filter((u) => u.passwordSet && !u.disabled);

export type SignInResult = "ok" | "invalid" | "disabled";

export function signIn(email: string): SignInResult {
  const u = USERS.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
  if (!u || !u.passwordSet) return "invalid";
  if (u.disabled) return "disabled";
  const sites = sitesOf(u);
  write({ code: u.code, siteId: u.role === "manager" ? sites[0]?.id ?? "all" : "all" });
  return "ok";
}

export const signOut = () => write(null);

export interface Shell {
  /** Employee code of the signed-in user. */
  me: string;
  /** Spread onto the screen: what its AppShell needs. */
  props: {
    role: BackofficeUser["role"];
    userName: string;
    sites: Site[];
    siteId: SiteSelection;
    onSiteChange: (siteId: SiteSelection) => void;
    onSignOut: () => void;
  };
}

/**
 * Props every signed-in screen passes to AppShell. Sends people who are not signed in to the
 * login page, and people whose role does not have this menu to the dashboard.
 */
export function useShell(nav: NavKey): Shell | null {
  const stored = useSyncExternalStore(subscribe, read, () => undefined);
  const router = useRouter();
  const user = stored ? USERS.find((u) => u.code === stored.code) : undefined;
  const allowed = !!user && !!NAV_ITEMS.find((n) => n.key === nav)?.roles.includes(user.role);

  useEffect(() => {
    if (stored === undefined) return;
    if (!user) router.replace("/login");
    else if (!allowed) router.replace("/");
  }, [stored, user, allowed, router]);

  if (!stored || !user || !allowed) return null;
  return {
    me: user.code,
    props: {
      role: user.role,
      userName: user.name,
      sites: sitesOf(user),
      siteId: stored.siteId,
      onSiteChange: (siteId) => write({ ...stored, siteId }),
      onSignOut: () => { signOut(); router.push("/login"); },
    },
  };
}
