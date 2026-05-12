import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";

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
    <Card dashed padding={false} className="flex flex-col items-start gap-2 p-6 sm:p-8">
      <h3 className="text-base font-semibold tracking-tight text-[var(--color-text)]">{title}</h3>
      <p className="max-w-prose text-sm leading-relaxed text-[var(--color-text-muted)]">{description}</p>
      {action ? <div className="mt-1">{action}</div> : null}
    </Card>
  );
}
