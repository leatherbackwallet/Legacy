import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { PersonNodeData } from "@/features/tree/buildLayout";

export function PersonFlowNode({ data, selected }: NodeProps) {
  const { person, label } = data as PersonNodeData;
  return (
    <div
      className={`w-[180px] rounded-xl border bg-[var(--color-surface-2)] p-3 shadow-sm ${
        selected ? "border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/40" : "border-[var(--color-border)]"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-[var(--color-border)]" />
      <div className="flex items-center gap-2">
        {person.profile_photo_url ? (
          <img
            src={person.profile_photo_url}
            alt={label}
            className="h-10 w-10 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-0)] text-sm font-semibold text-[var(--color-text-muted)]">
            {label.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[var(--color-text)]">{label}</p>
          {person.family_name?.trim() ? (
            <p className="truncate text-xs text-[var(--color-text-muted)]">Family: {person.family_name.trim()}</p>
          ) : null}
          <p className="truncate text-xs text-[var(--color-text-muted)]">
            {person.living_status === "deceased" ? "Deceased" : "Living"}
          </p>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-[var(--color-border)]" />
    </div>
  );
}
