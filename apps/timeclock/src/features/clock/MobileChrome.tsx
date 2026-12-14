import Link from "next/link";
import type { ReactNode } from "react";
import { BackIcon, ClockIcon, HomeIcon } from "./icons";

/** Top bar for inner pages: back arrow to home and a title. */
export function TopBar({ title, backHref = "/", tone = "light" }: { title: string; backHref?: string; tone?: "light" | "dark" }) {
  return (
    <header className={`flex items-center gap-2 px-3 pb-3 pt-5 ${tone === "dark" ? "text-white" : ""}`}>
      <Link href={backHref} aria-label="กลับ" className="btn btn-ghost btn-circle size-11 min-h-11">
        <BackIcon className="size-6" />
      </Link>
      <h1 className="text-lg font-semibold">{title}</h1>
    </header>
  );
}

/** Bottom tab bar shared by Home and History. */
export function BottomNav({ current }: { current: "home" | "history" }) {
  const item = (key: "home" | "history", href: string, label: string, icon: ReactNode) => (
    <Link
      href={href}
      aria-current={current === key ? "page" : undefined}
      className={`flex h-13 flex-col items-center justify-center gap-0.5 text-xs ${current === key ? "font-semibold text-primary" : "font-medium text-muted"}`}
    >
      {icon}
      {label}
    </Link>
  );
  return (
    <nav aria-label="เมนูหลัก" className="sticky bottom-0 mt-4 grid grid-cols-2 border-t border-base-300 bg-base-100 px-5 pb-5 pt-2">
      {item("home", "/", "หน้าหลัก", <HomeIcon className="size-5.5" />)}
      {item("history", "/history", "ประวัติ", <ClockIcon className="size-5.5" />)}
    </nav>
  );
}
