/**
 * Primary layout primitive: elevated surface with radius and shadow for a minimal “card stack” UI.
 */
import type { HTMLAttributes, ReactNode } from "react";

const shell =
  "rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] shadow-[var(--shadow-card)]";

export function Card({
  children,
  className = "",
  padding = true,
  dashed = false,
  ...props
}: Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  children: ReactNode;
  /** When false, omit default padding so headers/toolbars can control spacing. */
  padding?: boolean;
  dashed?: boolean;
}) {
  return (
    <div
      className={`${shell} ${dashed ? "border-dashed bg-[var(--color-surface-1)]/70" : ""} ${
        padding ? "p-3.5 sm:p-4" : ""
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}
