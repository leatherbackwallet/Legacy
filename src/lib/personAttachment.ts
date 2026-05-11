/**
 * Who counts as "in the graph" for tree layout: any couple or child-parent row touches a person.
 * People with no such rows are unattached and can be shown as floating nodes.
 */
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

export function getAttachedPersonIds(couples: CoupleRow[], childParents: ChildParentRow[]): Set<string> {
  const s = new Set<string>();
  for (const c of couples) {
    s.add(c.person1_id);
    s.add(c.person2_id);
  }
  for (const r of childParents) {
    s.add(r.child_id);
    if (r.parent1_id) s.add(r.parent1_id);
    if (r.parent2_id) s.add(r.parent2_id);
  }
  return s;
}

export function getUnattachedPersonIds(
  persons: PersonRow[],
  couples: CoupleRow[],
  childParents: ChildParentRow[],
): string[] {
  const attached = getAttachedPersonIds(couples, childParents);
  return persons.filter((p) => !attached.has(p.id)).map((p) => p.id);
}
