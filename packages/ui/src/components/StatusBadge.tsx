import type { ReactNode } from "react";

export type StatusTone = "neutral" | "success" | "warning" | "error" | "info";

const toneClass: Record<StatusTone, string> = {
  neutral: "bg-base-300 text-base-content",
  success: "badge-success",
  warning: "badge-warning",
  error: "badge-error",
  info: "badge-info",
};

const dotClass: Record<StatusTone, string> = {
  neutral: "bg-muted",
  success: "bg-green-600",
  warning: "bg-amber-500",
  error: "bg-red-600",
  info: "bg-blue-600",
};

export interface StatusBadgeProps {
  tone?: StatusTone;
  /** Show a small coloured dot before the label, e.g. for a live state. */
  dot?: boolean;
  children: ReactNode;
}

export function StatusBadge({ tone = "neutral", dot = false, children }: StatusBadgeProps) {
  return (
    <span className={`badge border-0 font-semibold gap-1.5 ${toneClass[tone]}`}>
      {dot && <span aria-hidden="true" className={`size-2 rounded-full ${dotClass[tone]}`} />}
      {children}
    </span>
  );
}
