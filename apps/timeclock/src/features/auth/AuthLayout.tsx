import type { ReactNode } from "react";
import { ClockIcon } from "../clock/icons";

export interface AuthLayoutProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared shell for the mobile sign-in screens: logo, heading, form, footer note. */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-full flex-col gap-8 bg-base-100 px-6 pb-8 pt-16 text-base-content">
      <div className="flex flex-col gap-4">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-content">
          <ClockIcon className="size-7.5" />
        </div>
        <h1 className="text-[28px] font-bold leading-tight">{title}</h1>
        {description && <div className="text-[15px] leading-relaxed text-muted">{description}</div>}
      </div>
      {children}
      {footer && <div className="mt-auto text-center text-sm leading-relaxed text-muted">{footer}</div>}
    </div>
  );
}
