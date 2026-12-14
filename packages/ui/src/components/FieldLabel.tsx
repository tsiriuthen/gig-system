import type { MouseEvent, ReactNode } from "react";

export interface FieldLabelProps {
  /** id of the input this label names. */
  htmlFor: string;
  className?: string;
  children: ReactNode;
}

// Clicking the caption must not focus the input: only a click on the box itself does.
const ignoreClick = (event: MouseEvent) => event.preventDefault();

/**
 * Caption above an input. Stays a real <label for> so screen readers still read
 * it as the input's name, but a click on the text does not move focus.
 */
export function FieldLabel({ htmlFor, className = "text-sm font-semibold", children }: FieldLabelProps) {
  return (
    <label htmlFor={htmlFor} className={`w-fit cursor-default ${className}`} onClick={ignoreClick}>
      {children}
    </label>
  );
}
