"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { navFor, roleLabel, type NavKey, type Role } from "./nav";
import { UserMenu } from "./UserMenu";

export interface Site {
  id: string;
  name: string;
}

/** "all" is offered to HR and admins only (intake A2). */
export type SiteSelection = string | "all";

export interface AppShellProps {
  role: Role;
  userName: string;
  /** Sites this user may see: every site for HR and admins, the managed ones for a site manager. */
  sites: Site[];
  siteId: SiteSelection;
  current: NavKey;
  /** Pending counts shown on menu items (intake C3). Zero or missing hides the badge. */
  badges?: Partial<Record<NavKey, number>>;
  title: string;
  /** Right side of the page header, e.g. the date. */
  headerAside?: ReactNode;
  onSiteChange?: (siteId: SiteSelection) => void;
  onSignOut?: () => void;
  /** Profile photo; initials are shown when missing. */
  avatarUrl?: string;
  /** Stories only: show the user menu already open. */
  userMenuOpen?: boolean;
  children: ReactNode;
}

export function AppShell({
  role, userName, sites, siteId, current, badges = {}, title, headerAside, onSiteChange, onSignOut, avatarUrl, userMenuOpen, children,
}: AppShellProps) {
  const canSeeAll = role !== "manager";
  const items = navFor(role);

  return (
    <div className="flex h-full min-h-0 bg-base-200">
      <aside className="flex w-64 shrink-0 flex-col border-r border-base-300 bg-base-100">
        <div className="flex h-16 items-center gap-2.5 px-6">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-content">G</span>
          <span className="font-semibold">Gig Backoffice</span>
        </div>
        <nav aria-label="เมนูหลัก" className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="flex flex-col gap-0.5">
            {items.map(({ key, label, href, icon: Icon }) => {
              const active = key === current;
              const count = badges[key] ?? 0;
              return (
                <li key={key}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm ${active ? "bg-secondary font-semibold text-secondary-content" : "text-base-content hover:bg-base-200"}`}
                  >
                    <Icon className="size-5 shrink-0" />
                    <span className="flex-1 truncate">{label}</span>
                    {count > 0 && (
                      <span className="badge badge-sm min-w-6 border-0 bg-primary font-semibold text-primary-content">
                        {count}
                        <span className="sr-only"> รายการรอดำเนินการ</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-base-300 bg-base-100 px-8">
          <SitePicker sites={sites} siteId={siteId} canSeeAll={canSeeAll} onChange={onSiteChange} />
          <div className="ml-auto">
            <UserMenu name={userName} position={roleLabel[role]} avatarUrl={avatarUrl} onSignOut={onSignOut} initialOpen={userMenuOpen} />
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto px-8 py-6 [scrollbar-gutter:stable]">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h1 className="text-2xl font-semibold">{title}</h1>
            {headerAside}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

function SitePicker({ sites, siteId, canSeeAll, onChange }: { sites: Site[]; siteId: SiteSelection; canSeeAll: boolean; onChange?: (id: SiteSelection) => void }) {
  // A manager with one site has nothing to switch to.
  if (!canSeeAll && sites.length === 1) {
    return (
      <div className="text-sm">
        <span className="text-muted">สถานที่ </span>
        <span className="font-semibold">{sites[0].name}</span>
      </div>
    );
  }
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted">สถานที่</span>
      <select className="select select-sm h-9 w-56 font-semibold" value={siteId} onChange={(e) => onChange?.(e.target.value)}>
        {canSeeAll && <option value="all">ทุกสาขา</option>}
        {sites.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
    </label>
  );
}
