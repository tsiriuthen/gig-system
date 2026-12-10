import type { ReactNode } from "react";

export interface FormAlertProps {
  id?: string;
  tone?: "error" | "warning" | "success";
  children: ReactNode;
}

const toneClass = {
  error: "alert-error",
  warning: "alert-warning",
  success: "alert-success",
};

export function FormAlert({ id, tone = "error", children }: FormAlertProps) {
  return (
    <div id={id} role={tone === "success" ? "status" : "alert"} className={`alert ${toneClass[tone]} items-start rounded-xl border-0 text-sm leading-relaxed`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 size-5 shrink-0">
        {tone === "success" ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>}
      </svg>
      <div>{children}</div>
    </div>
  );
}
