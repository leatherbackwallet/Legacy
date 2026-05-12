import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "destructive";

const base =
  "touch-manipulation inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl px-3.5 py-2 text-sm font-medium tracking-tight transition-[background,box-shadow,opacity,transform] duration-150 focus-ring disabled:opacity-45 disabled:pointer-events-none active:scale-[0.98] sm:min-h-10 sm:min-w-10 sm:py-0";

const variants: Record<Variant, string> = {
  primary: "bg-[var(--color-accent)] text-[var(--color-accent-foreground)] hover:opacity-90",
  secondary:
    "bg-[var(--color-surface-2)] text-[var(--color-text)] border border-[var(--color-border)] hover:bg-[var(--color-surface-1)]",
  ghost: "bg-transparent text-[var(--color-text)] hover:bg-[var(--color-surface-2)]",
  destructive: "bg-[var(--color-danger)] text-white hover:opacity-90",
};

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}
