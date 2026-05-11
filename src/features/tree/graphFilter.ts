import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";
import { getAttachedPersonIds } from "@/lib/personAttachment";

function eligibleForBranchPull(p: PersonRow | undefined, branchId: string): boolean {
  if (!p) return false;
  return p.primary_branch_id === branchId || p.primary_branch_id === null;
}

/**
 * Start from people tagged with `branchId`, then add anyone reachable by alternating:
 * - child–parent links, or
 * - active couple links,
 * where each newly added person is untagged or on the same branch (never a different branch tag).
 * So parents/siblings/partners stay visible next to a tagged person without pulling arbitrary strangers.
 */
function expandIdsByRelationships(
  persons: PersonRow[],
  couples: CoupleRow[],
  childParents: ChildParentRow[],
  branchId: string,
): Set<string> {
  const byId = new Map(persons.map((p) => [p.id, p]));
  const ids = new Set(
    persons.filter((p) => p.primary_branch_id === branchId).map((p) => p.id),
  );
  const activeCouples = couples.filter((c) => c.status === "active");
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of childParents) {
      const childOk = ids.has(row.child_id);
      const p1 = row.parent1_id ? byId.get(row.parent1_id) : undefined;
      const p2 = row.parent2_id ? byId.get(row.parent2_id) : undefined;
      if (childOk) {
        if (row.parent1_id && eligibleForBranchPull(p1, branchId) && !ids.has(row.parent1_id)) {
          ids.add(row.parent1_id);
          changed = true;
        }
        if (row.parent2_id && eligibleForBranchPull(p2, branchId) && !ids.has(row.parent2_id)) {
          ids.add(row.parent2_id);
          changed = true;
        }
      }
      const parentInSet =
        (row.parent1_id && ids.has(row.parent1_id)) || (row.parent2_id && ids.has(row.parent2_id));
      if (parentInSet) {
        const ch = byId.get(row.child_id);
        if (eligibleForBranchPull(ch, branchId) && !ids.has(row.child_id)) {
          ids.add(row.child_id);
          changed = true;
        }
      }
    }
    for (const c of activeCouples) {
      const a = byId.get(c.person1_id);
      const b = byId.get(c.person2_id);
      if (ids.has(c.person1_id) && eligibleForBranchPull(b, branchId) && !ids.has(c.person2_id)) {
        ids.add(c.person2_id);
        changed = true;
      }
      if (ids.has(c.person2_id) && eligibleForBranchPull(a, branchId) && !ids.has(c.person1_id)) {
        ids.add(c.person1_id);
        changed = true;
      }
    }
  }
  return ids;
}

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
  const ids = expandIdsByRelationships(persons, couples, childParents, branchId);
  const attached = getAttachedPersonIds(couples, childParents);
  for (const p of persons) {
    if (attached.has(p.id)) continue;
    if (p.primary_branch_id === null || p.primary_branch_id === branchId) {
      ids.add(p.id);
    }
  }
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
