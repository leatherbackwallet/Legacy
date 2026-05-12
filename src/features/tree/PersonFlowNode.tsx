import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { PersonNodeData } from "@/features/tree/buildLayout";
import { clanCardTint } from "@/lib/familyCardColors";

const handleDot =
  "!h-2 !w-2 !min-h-0 !min-w-0 !border-0 shadow-[0_0_0_1px_var(--color-surface-2)] !bg-[var(--color-border)]";

export function PersonFlowNode({ data, selected }: NodeProps) {
  const {
    person,
    label,
    floating,
    searchDimmed,
    searchActive,
    edgeEndpointHighlight,
    edgeDimmed,
  } = data as PersonNodeData;
  const clanStyle = !floating ? clanCardTint(person.family_name) : undefined;
  const baseBorder = selected ? "border-[var(--color-accent)]" : clanStyle ? "border" : "border-[var(--color-border)]";
  const isLiving = person.living_status === "living";
  const searchMatch = Boolean(searchActive && !searchDimmed);
  const edgeBright = Boolean(edgeEndpointHighlight);
  const bright = searchMatch || edgeBright;
  const fade = !bright && ((searchActive && searchDimmed) || edgeDimmed);
  const floatingClass = floating ? "border-dashed" : "";
  const opacityClass = fade ? "opacity-[0.28]" : !searchActive && floating ? "opacity-95" : "";

  return (
    <div
      title="Click for profile summary. Double-click to edit."
      className={`relative w-[180px] rounded-2xl border bg-[var(--color-surface-2)] p-3 shadow-sm ring-1 ring-[var(--color-border)]/25 transition-[opacity,transform,box-shadow] duration-150 ${baseBorder} ${
        selected ? "ring-2 ring-[var(--color-accent)]/40" : ""
      } ${bright ? "z-10 scale-[1.02] ring-2 ring-[var(--color-accent)]/55 shadow-md" : ""} ${floatingClass} ${opacityClass}`}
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
      <Handle
        id="from-parents"
        type="target"
        position={Position.Top}
        className={`${handleDot} !left-1/2 !top-0 !-translate-x-1/2`}
      />
      <Handle
        id="left-in"
        type="target"
        position={Position.Left}
        style={{ top: "40%" }}
        className={`${handleDot} !left-0 !-translate-y-1/2`}
      />
      <Handle
        id="left-out"
        type="source"
        position={Position.Left}
        style={{ top: "62%" }}
        className={`${handleDot} !left-0 !-translate-y-1/2`}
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
        id="right-in"
        type="target"
        position={Position.Right}
        style={{ top: "40%" }}
        className={`${handleDot} !right-0 !translate-x-0 !-translate-y-1/2`}
      />
      <Handle
        id="right-out"
        type="source"
        position={Position.Right}
        style={{ top: "62%" }}
        className={`${handleDot} !right-0 !translate-x-0 !-translate-y-1/2`}
      />
      <Handle
        id="to-children"
        type="source"
        position={Position.Bottom}
        className={`${handleDot} !bottom-0 !left-1/2 !-translate-x-1/2`}
      />
    </div>
  );
}
