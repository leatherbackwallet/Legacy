import { describe, expect, it } from "vitest";
import { nextParentSlot, type ParentKind } from "@/lib/parentCprSlot";
import type { ChildParentRow } from "@/types/database";

const row = (p1: string | null, p2: string | null): ChildParentRow =>
  ({
    id: "c",
    family_id: "f",
    child_id: "child",
    parent1_id: p1,
    parent2_id: p2,
    parent1_lineage_type: "biological",
    parent2_lineage_type: p2 ? "biological" : null,
    household_type: "nuclear",
    notes: null,
    source_ids: [],
    created_at: "",
    updated_at: "",
  }) as ChildParentRow;

describe("nextParentSlot", () => {
  it("prefers parent1 for father on empty CPR", () => {
    expect(nextParentSlot(undefined, "father")).toBe(1);
  });
  it("prefers parent2 for mother on empty CPR", () => {
    expect(nextParentSlot(undefined, "mother")).toBe(2);
  });
  it("puts father in parent2 when parent1 is taken", () => {
    expect(nextParentSlot(row("dad", null), "father")).toBe(2);
  });
  it("puts mother in parent1 when parent2 is taken", () => {
    expect(nextParentSlot(row(null, "mom"), "mother")).toBe(1);
  });
  it("throws when both slots filled", () => {
    expect(() => nextParentSlot(row("a", "b"), "father" as ParentKind)).toThrow();
  });
});
