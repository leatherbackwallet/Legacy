import type { SelectHTMLAttributes } from "react";

export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`h-11 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 text-base text-[var(--color-text)] focus-ring sm:h-10 sm:min-h-10 sm:text-[15px] ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}
