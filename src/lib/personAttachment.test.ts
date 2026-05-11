import { describe, expect, it } from "vitest";
import { getAttachedPersonIds, getUnattachedPersonIds } from "@/lib/personAttachment";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

const person = (id: string): PersonRow =>
  ({ id, family_id: "f1", first_name: id, last_name: "X" }) as PersonRow;

describe("personAttachment", () => {
  it("marks everyone touched by a couple or child-parent row as attached", () => {
    const couples: CoupleRow[] = [
      {
        id: "c1",
        family_id: "f1",
        person1_id: "a",
        person2_id: "b",
        relationship_type: "married_spouse",
        start_date: null,
        end_date: null,
        place: null,
        status: "active",
        notes: null,
        source_ids: [],
        created_at: "",
        updated_at: "",
      },
    ];
    const cprs: ChildParentRow[] = [
      {
        id: "r1",
        family_id: "f1",
        child_id: "kid",
        parent1_id: "a",
        parent2_id: null,
        parent1_lineage_type: "biological",
        parent2_lineage_type: null,
        household_type: "single_parent",
        notes: null,
        source_ids: [],
        created_at: "",
        updated_at: "",
      },
    ];
    const s = getAttachedPersonIds(couples, cprs);
    expect([...s].sort()).toEqual(["a", "b", "kid"]);
  });

  it("lists unattached people only", () => {
    const persons = [person("solo"), person("a"), person("kid")];
    const cprs: ChildParentRow[] = [
      {
        id: "r1",
        family_id: "f1",
        child_id: "kid",
        parent1_id: "a",
        parent2_id: null,
        parent1_lineage_type: "biological",
        parent2_lineage_type: null,
        household_type: "single_parent",
        notes: null,
        source_ids: [],
        created_at: "",
        updated_at: "",
      },
    ];
    expect(getUnattachedPersonIds(persons, [], cprs)).toEqual(["solo"]);
  });
});
