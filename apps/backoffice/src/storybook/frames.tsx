import type { ReactNode } from "react";

/** Desktop-sized frame (1440×900). The backoffice is desktop-only (intake E1). */
export function DesktopFrame({ children }: { children: ReactNode }) {
  return (
    <div className="h-[900px] w-[1440px] overflow-hidden rounded-2xl border border-base-300 bg-base-200 shadow-sm">
      {children}
    </div>
  );
}
