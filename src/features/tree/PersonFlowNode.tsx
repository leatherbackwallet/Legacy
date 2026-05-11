import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { PersonNodeData } from "@/features/tree/buildLayout";
import { clanCardTint } from "@/lib/familyCardColors";

export function PersonFlowNode({ data, selected }: NodeProps) {
  const { person, label, floating } = data as PersonNodeData;
  const clanStyle = !floating ? clanCardTint(person.family_name) : undefined;
  const baseBorder = selected ? "border-[var(--color-accent)]" : clanStyle ? "border" : "border-[var(--color-border)]";
  const isLiving = person.living_status === "living";

  return (
    <div
      className={`relative w-[180px] rounded-xl border bg-[var(--color-surface-2)] p-3 shadow-sm ${baseBorder} ${
        selected ? "ring-2 ring-[var(--color-accent)]/40" : ""
      } ${floating ? "border-dashed opacity-95" : ""}`}
      style={
        selected && clanStyle
          ? { background: clanStyle.background }
          : !selected
            ? clanStyle
            : undefined
      }
    >
      {isLiving ? (
        <span
          className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[var(--color-success)] shadow-[0_0_0_2px_var(--color-surface-2)]"
          title="Living"
          aria-label="Living"
        />
      ) : null}
      <Handle type="target" position={Position.Top} className="!bg-[var(--color-border)]" />
      <Handle
        id="spouse-in"
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !min-h-0 !min-w-0 !border-0 !bg-[var(--color-border)]"
      />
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
          {person.gender?.trim() ? (
            <p className="truncate text-xs text-[var(--color-text-muted)]">
              {person.gender.trim().charAt(0).toUpperCase()}
              {person.gender.trim().slice(1).toLowerCase()}
            </p>
          ) : null}
          {!isLiving ? (
            <p className="truncate text-xs text-[var(--color-text-muted)]">
              {person.living_status === "deceased" ? "Deceased" : "Unknown"}
            </p>
          ) : null}
        </div>
      </div>
      <Handle
        id="spouse-out"
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !min-h-0 !min-w-0 !border-0 !bg-[var(--color-border)]"
      />
      <Handle type="source" position={Position.Bottom} className="!bg-[var(--color-border)]" />
    </div>
  );
}
