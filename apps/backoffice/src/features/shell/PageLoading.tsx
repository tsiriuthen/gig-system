import { AppShell, type AppShellProps } from "./AppShell";
import { NAV_ITEMS } from "./nav";

/** The menu item a path belongs to: "/applicants/12" → ใบสมัคร. */
export const navItemFor = (pathname: string) =>
  NAV_ITEMS.find((n) => (n.href === "/" ? pathname === "/" : pathname === n.href || pathname.startsWith(`${n.href}/`)));

/**
 * Shown the moment a menu item is clicked, while the next page gets ready: the real menu with
 * the new item already selected, and grey blocks where the page will be.
 */
export function PageLoading(props: Omit<AppShellProps, "children">) {
  return (
    <AppShell {...props}>
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="กำลังโหลด">
        <div className="skeleton h-10 w-[32rem]" />
        <div className="skeleton h-[30rem] w-full" />
      </div>
    </AppShell>
  );
}
