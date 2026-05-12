import type { InputHTMLAttributes } from "react";

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`h-11 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 text-base text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus-ring sm:h-10 sm:min-h-10 sm:text-[15px] ${className}`}
      {...rest}
    />
  );
}
