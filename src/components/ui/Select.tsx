import type { SelectHTMLAttributes } from "react";

export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`min-h-touch w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 text-[16px] text-[var(--color-text)] focus-ring ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}
