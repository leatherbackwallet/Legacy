import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

/** Narrow graph to people tagged with one lineage branch (single-workspace lines). */
export function filterFamilyGraphByBranch(
  persons: PersonRow[],
  couples: CoupleRow[],
  childParents: ChildParentRow[],
  branchId: string | null,
): { persons: PersonRow[]; couples: CoupleRow[]; childParents: ChildParentRow[] } {
  if (!branchId) {
    return { persons, couples, childParents };
  }
  const ids = new Set(
    persons.filter((p) => p.primary_branch_id === branchId).map((p) => p.id),
  );
  const fp = persons.filter((p) => ids.has(p.id));
  const fc = couples.filter((c) => ids.has(c.person1_id) && ids.has(c.person2_id));
  const fcp = childParents.filter(
    (c) =>
      ids.has(c.child_id) &&
      (!c.parent1_id || ids.has(c.parent1_id)) &&
      (!c.parent2_id || ids.has(c.parent2_id)),
  );
  return { persons: fp, couples: fc, childParents: fcp };
}
