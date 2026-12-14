import type { ReactNode } from "react";

export interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/** Centred card on a grey page, shared by the sign-in screens. Desktop only (intake E1). */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <div className="grid h-full min-h-dvh place-items-center bg-base-200 px-6 py-12">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-primary font-bold text-primary-content">G</span>
          <span className="text-lg font-semibold">Gig Backoffice</span>
        </div>
        <div className="rounded-box border border-base-300 bg-base-100 p-8">
          <h1 className="text-xl font-semibold">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  );
}
