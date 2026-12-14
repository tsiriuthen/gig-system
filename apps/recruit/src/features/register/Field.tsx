import type { ReactNode } from "react";
import { FieldLabel } from "@gig/ui";

export interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** Use for groups of checkboxes; renders a fieldset with a legend. */
  group?: boolean;
  children: ReactNode;
}

export function Field({ id, label, required, error, hint, group, children }: FieldProps) {
  const labelText = (
    <>
      {label}
      {required ? <span className="text-red-700"> *</span> : <span className="font-normal text-muted"> (ไม่บังคับ)</span>}
    </>
  );
  const note = error ? (
    <p id={`${id}-error`} className="text-sm font-medium text-red-700">
      {error}
    </p>
  ) : hint ? (
    <p id={`${id}-hint`} className="text-sm text-muted">
      {hint}
    </p>
  ) : null;

  if (group) {
    return (
      <fieldset className="flex flex-col gap-2" aria-describedby={error ? `${id}-error` : undefined}>
        <legend className="mb-2 text-sm font-semibold">{labelText}</legend>
        {children}
        {note}
      </fieldset>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel htmlFor={id} className="text-sm font-semibold">
        {labelText}
      </FieldLabel>
      {children}
      {note}
    </div>
  );
}

/** Checkbox styled as a selectable chip. */
export function Chip({ label, sub, checked, onChange }: { label: string; sub?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-field border border-base-300 bg-base-100 px-3 py-2 text-[15px] font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
      {sub && <span className="text-xs font-normal opacity-80">{sub}</span>}
    </label>
  );
}
