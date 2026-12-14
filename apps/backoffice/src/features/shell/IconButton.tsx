"use client";

import Link from "next/link";

/**
 * A small icon-only action for table rows. The full label shows as a tooltip on hover or keyboard focus,
 * and is the button's accessible name.
 */
export function IconButton({ label, icon: I, onClick, href, tone }: {
  label: string;
  icon: (p: { className?: string }) => React.ReactNode;
  onClick?: () => void;
  /** Navigates instead of acting. */
  href?: string;
  tone?: "danger" | "primary";
}) {
  const cls = `btn btn-ghost btn-xs btn-square ${tone === "danger" ? "text-red-700" : tone === "primary" ? "text-primary" : ""}`;
  return (
    <span className="tooltip" data-tip={label}>
      {href
        ? <Link href={href} aria-label={label} className={cls}><I className="size-4" /></Link>
        : <button type="button" aria-label={label} className={cls} onClick={onClick}><I className="size-4" /></button>}
    </span>
  );
}
