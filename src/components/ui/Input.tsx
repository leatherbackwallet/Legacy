import type { InputHTMLAttributes } from "react";

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-touch w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 text-[16px] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus-ring ${className}`}
      {...rest}
    />
  );
}
