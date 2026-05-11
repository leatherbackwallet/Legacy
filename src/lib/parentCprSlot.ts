/**
 * Maps "father" / "mother" UI to child_parent_relationships slots (parent1 vs parent2).
 * Father prefers parent1; mother prefers parent2; the other slot is used if the preferred one is taken.
 */
import type { ChildParentRow } from "@/types/database";

export type ParentKind = "father" | "mother";

export function nextParentSlot(existing: ChildParentRow | undefined, kind: ParentKind): 1 | 2 {
  if (!existing) {
    return kind === "father" ? 1 : 2;
  }
  if (kind === "father") {
    if (!existing.parent1_id) return 1;
    if (!existing.parent2_id) return 2;
  } else {
    if (!existing.parent2_id) return 2;
    if (!existing.parent1_id) return 1;
  }
  throw new Error("Both parent slots are filled. Remove or merge relationships first.");
}
