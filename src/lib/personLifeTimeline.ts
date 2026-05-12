/**
 * Builds dated milestones for a life timeline from a person row and graph edges.
 * Uses birth/death on self, partnership start dates, and birth dates on children and same-parent siblings.
 */
import { displayNameForPerson } from "@/lib/displayName";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

export type LifeTimelineEvent = {
  id: string;
  /** ISO or partial date string from DB */
  dateRaw: string | null;
  /** ms for sorting; null sorts last */
  timestamp: number | null;
  dateLabel: string;
  title: string;
  subtitle?: string;
};

function parseSortKey(iso: string | null | undefined): number | null {
  if (!iso?.trim()) return null;
  const t = Date.parse(iso.trim());
  return Number.isFinite(t) ? t : null;
}

function formatDateLabel(iso: string | null | undefined): string {
  if (!iso?.trim()) return "Date unknown";
  const t = Date.parse(iso.trim());
  if (!Number.isFinite(t)) return iso.trim();
  return new Date(t).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function buildLifeTimelineEvents(
  person: PersonRow,
  persons: PersonRow[],
  couples: CoupleRow[],
  childParents: ChildParentRow[],
): LifeTimelineEvent[] {
  const pid = person.id;
  const out: LifeTimelineEvent[] = [];

  if (person.birth_date?.trim()) {
    const raw = person.birth_date.trim();
    out.push({
      id: `self-birth-${pid}`,
      dateRaw: raw,
      timestamp: parseSortKey(raw),
      dateLabel: formatDateLabel(raw),
      title: "Born",
      subtitle: person.birth_place?.trim() || undefined,
    });
  }

  for (const c of couples) {
    if (c.person1_id !== pid && c.person2_id !== pid) continue;
    const otherId = c.person1_id === pid ? c.person2_id : c.person1_id;
    const other = persons.find((p) => p.id === otherId);
    const partnerLabel = other ? displayNameForPerson(other) : "Partner";
    const rel = c.relationship_type.replaceAll("_", " ");
    const start = c.start_date?.trim() || null;
    const ts = parseSortKey(start);
    const parts: string[] = [];
    if (c.end_date?.trim()) parts.push(`Ended ${formatDateLabel(c.end_date)}`);
    if (c.status && c.status !== "active") parts.push(c.status.replaceAll("_", " "));
    out.push({
      id: `couple-${c.id}`,
      dateRaw: start,
      timestamp: ts,
      dateLabel: start ? formatDateLabel(start) : "Date unknown",
      title: `${rel}: ${partnerLabel}`,
      subtitle: parts.length ? parts.join(" · ") : undefined,
    });
  }

  const childRows = childParents.filter((row) => row.parent1_id === pid || row.parent2_id === pid);
  for (const row of childRows) {
    const ch = persons.find((p) => p.id === row.child_id);
    if (!ch?.birth_date?.trim()) continue;
    const raw = ch.birth_date.trim();
    out.push({
      id: `child-birth-${row.child_id}`,
      dateRaw: raw,
      timestamp: parseSortKey(raw),
      dateLabel: formatDateLabel(raw),
      title: `Child born: ${displayNameForPerson(ch)}`,
    });
  }

  const myRow = childParents.find((r) => r.child_id === pid);
  if (myRow) {
    const a = myRow.parent1_id;
    const b = myRow.parent2_id;
    const sibRows = childParents.filter(
      (r) => r.child_id !== pid && r.parent1_id === a && r.parent2_id === b,
    );
    for (const row of sibRows) {
      const s = persons.find((p) => p.id === row.child_id);
      if (!s?.birth_date?.trim()) continue;
      const raw = s.birth_date.trim();
      out.push({
        id: `sibling-birth-${row.child_id}`,
        dateRaw: raw,
        timestamp: parseSortKey(raw),
        dateLabel: formatDateLabel(raw),
        title: `Sibling born: ${displayNameForPerson(s)}`,
      });
    }
  }

  if (person.death_date?.trim()) {
    const raw = person.death_date.trim();
    out.push({
      id: `self-death-${pid}`,
      dateRaw: raw,
      timestamp: parseSortKey(raw),
      dateLabel: formatDateLabel(raw),
      title: "Died",
      subtitle: person.death_place?.trim() || undefined,
    });
  }

  out.sort((x, y) => {
    if (x.timestamp != null && y.timestamp != null) return x.timestamp - y.timestamp;
    if (x.timestamp != null) return -1;
    if (y.timestamp != null) return 1;
    return x.title.localeCompare(y.title, undefined, { sensitivity: "base" });
  });

  return out;
}
