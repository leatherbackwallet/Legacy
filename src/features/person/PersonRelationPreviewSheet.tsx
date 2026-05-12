/**
 * Read-only summary of a person and their immediate relations; single-click on tree opens this instead of the editor.
 */
import { useMemo } from "react";
import { SidePanel } from "@/components/ui/SidePanel";
import { Button } from "@/components/ui/Button";
import { displayNameForPerson } from "@/lib/displayName";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

type PersonRelationPreviewSheetProps = {
  open: boolean;
  person: PersonRow;
  persons: PersonRow[];
  couples: CoupleRow[];
  childParents: ChildParentRow[];
  onClose: () => void;
  onEditProfile: () => void;
};

function RelationList({ label, names }: { label: string; names: string[] }) {
  if (names.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">{label}</p>
      <ul className="mt-1 list-inside list-disc text-sm text-[var(--color-text)]">
        {names.map((n, i) => (
          <li key={`${label}-${i}-${n}`}>{n}</li>
        ))}
      </ul>
    </div>
  );
}

export function PersonRelationPreviewSheet({
  open,
  person,
  persons,
  couples,
  childParents,
  onClose,
  onEditProfile,
}: PersonRelationPreviewSheetProps) {
  const title = displayNameForPerson(person);

  const parents = useMemo(() => {
    const row = childParents.find((c) => c.child_id === person.id);
    if (!row) return [];
    const names: string[] = [];
    if (row.parent1_id) {
      const p = persons.find((x) => x.id === row.parent1_id);
      if (p) names.push(displayNameForPerson(p));
    }
    if (row.parent2_id) {
      const p = persons.find((x) => x.id === row.parent2_id);
      if (p) names.push(displayNameForPerson(p));
    }
    return names;
  }, [person.id, childParents, persons]);

  const partners = useMemo(() => {
    const names: string[] = [];
    for (const c of couples) {
      if (c.person1_id !== person.id && c.person2_id !== person.id) continue;
      const otherId = c.person1_id === person.id ? c.person2_id : c.person1_id;
      const p = persons.find((x) => x.id === otherId);
      const label = p ? displayNameForPerson(p) : "Unknown";
      names.push(`${label} (${c.relationship_type.replaceAll("_", " ")})`);
    }
    return names;
  }, [person.id, couples, persons]);

  const children = useMemo(() => {
    const rows = childParents.filter((c) => c.parent1_id === person.id || c.parent2_id === person.id);
    const names: string[] = [];
    const seen = new Set<string>();
    for (const r of rows) {
      const ch = persons.find((p) => p.id === r.child_id);
      if (ch && !seen.has(ch.id)) {
        seen.add(ch.id);
        names.push(displayNameForPerson(ch));
      }
    }
    return names.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [person.id, childParents, persons]);

  const siblings = useMemo(() => {
    const row = childParents.find((c) => c.child_id === person.id);
    if (!row) return [];
    const a = row.parent1_id;
    const b = row.parent2_id;
    const names: string[] = [];
    const seen = new Set<string>();
    for (const r of childParents) {
      if (r.child_id === person.id) continue;
      if (r.parent1_id !== a || r.parent2_id !== b) continue;
      const s = persons.find((p) => p.id === r.child_id);
      if (s && !seen.has(s.id)) {
        seen.add(s.id);
        names.push(displayNameForPerson(s));
      }
    }
    return names.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [person.id, childParents, persons]);

  return (
    <SidePanel
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <p className="text-center text-xs text-[var(--color-text-muted)]">
            Double-click someone on the tree to open the full editor and timeline.
          </p>
          <Button type="button" className="w-full" onClick={onEditProfile}>
            Edit profile
          </Button>
        </div>
      }
    >
      <div className="flex gap-3 border-b border-[var(--color-border)] pb-3">
        {person.profile_photo_url ? (
          <img
            src={person.profile_photo_url}
            alt=""
            className="h-16 w-16 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-lg font-semibold text-[var(--color-text-muted)]">
            {title.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 text-sm">
          {person.family_name?.trim() ? (
            <p className="text-[var(--color-text-muted)]">Family: {person.family_name.trim()}</p>
          ) : null}
          {person.gender?.trim() ? (
            <p className="text-[var(--color-text-muted)]">
              {person.gender.trim().charAt(0).toUpperCase()}
              {person.gender.trim().slice(1).toLowerCase()}
            </p>
          ) : null}
          <p className="text-[var(--color-text-muted)]">
            {person.living_status === "living"
              ? "Living"
              : person.living_status === "deceased"
                ? "Deceased"
                : "Living status unknown"}
          </p>
          {person.birth_date?.trim() ? (
            <p className="text-[var(--color-text-muted)]">Born: {person.birth_date.trim()}</p>
          ) : null}
          {person.death_date?.trim() ? (
            <p className="text-[var(--color-text-muted)]">Died: {person.death_date.trim()}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 pt-1">
        <RelationList label="Parents" names={parents} />
        <RelationList label="Partners" names={partners} />
        <RelationList label="Children" names={children} />
        <RelationList label="Siblings (same parents)" names={siblings} />
        {!parents.length && !partners.length && !children.length && !siblings.length ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            No parents, partners, or children are linked yet. Use Edit profile to add relationships.
          </p>
        ) : null}
      </div>
    </SidePanel>
  );
}
