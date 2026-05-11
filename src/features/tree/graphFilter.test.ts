import { describe, expect, it } from "vitest";
import { filterFamilyGraphByBranch } from "@/features/tree/graphFilter";
import type { CoupleRow, PersonRow } from "@/types/database";

const basePerson = (overrides: Partial<PersonRow>): PersonRow =>
  ({
    id: "p1",
    family_id: "f1",
    primary_branch_id: null,
    first_name: "A",
    last_name: "B",
    family_name: null,
    middle_name: null,
    preferred_name: null,
    full_name_display: null,
    maiden_name: null,
    nickname: null,
    gender: null,
    pronouns: null,
    living_status: "unknown",
    birth_date: null,
    birth_date_precision: null,
    death_date: null,
    death_date_precision: null,
    birth_place: null,
    death_place: null,
    phone_number: null,
    email: null,
    address: null,
    short_bio: null,
    long_bio: null,
    profile_photo_url: null,
    gallery_media_ids: [],
    notes_count: 0,
    source_count: 0,
    visibility_level: "family",
    duplicate_candidate_ids: [],
    created_by: null,
    updated_by: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  }) as PersonRow;

describe("filterFamilyGraphByBranch", () => {
  it("returns all when branch filter is null", () => {
    const persons = [basePerson({ id: "a", primary_branch_id: "b1" }), basePerson({ id: "c", primary_branch_id: null })];
    const r = filterFamilyGraphByBranch(persons, [], [], null);
    expect(r.persons).toHaveLength(2);
  });

  it("keeps only people in the selected branch and edges inside the set", () => {
    const bid = "11111111-1111-1111-1111-111111111111";
    const p1 = basePerson({ id: "a", primary_branch_id: bid });
    const p2 = basePerson({ id: "b", primary_branch_id: bid });
    const p3 = basePerson({ id: "c", primary_branch_id: null });
    const couples: CoupleRow[] = [
      {
        id: "cr1",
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
      {
        id: "cr2",
        family_id: "f1",
        person1_id: "a",
        person2_id: "c",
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
    const r = filterFamilyGraphByBranch([p1, p2, p3], couples, [], bid);
    expect(r.persons.map((p) => p.id).sort()).toEqual(["a", "b"]);
    expect(r.couples).toHaveLength(1);
    expect(r.couples[0]!.id).toBe("cr1");
  });
});
