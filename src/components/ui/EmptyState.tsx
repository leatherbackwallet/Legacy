import type { ReactNode } from "react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-1)] p-6">
      <h3 className="text-base font-semibold text-[var(--color-text)]">{title}</h3>
      <p className="text-sm text-[var(--color-text-muted)]">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
