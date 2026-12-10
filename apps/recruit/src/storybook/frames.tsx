import type { ReactNode } from "react";

/** Phone-sized frame (390×844) for mobile screen stories. */
export function MobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="h-[844px] w-[390px] overflow-y-auto rounded-[32px] border border-base-300 bg-base-100 shadow-sm">
      {children}
    </div>
  );
}

/** Desktop-sized frame (1440×900) for station screen stories. */
export function DesktopFrame({ children }: { children: ReactNode }) {
  return (
    <div className="h-[900px] w-[1440px] overflow-y-auto rounded-2xl border border-base-300 shadow-sm">
      {children}
    </div>
  );
}
