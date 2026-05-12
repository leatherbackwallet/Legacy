import { describe, expect, it } from "vitest";
import { buildLifeTimelineEvents } from "@/lib/personLifeTimeline";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

const basePerson = (overrides: Partial<PersonRow>): PersonRow =>
  ({
    id: "p1",
    family_id: "f1",
    first_name: "A",
    last_name: "B",
    living_status: "unknown",
    birth_date: null,
    death_date: null,
    birth_place: null,
    death_place: null,
    ...overrides,
  }) as PersonRow;

describe("buildLifeTimelineEvents", () => {
  it("orders birth before death and includes child birth", () => {
    const person = basePerson({
      id: "me",
      birth_date: "1950-01-01",
      death_date: "2020-06-01",
    });
    const child = basePerson({ id: "c1", first_name: "Kid", birth_date: "1980-05-05" });
    const couples: CoupleRow[] = [];
    const cpr: ChildParentRow[] = [
      {
        id: "x",
        family_id: "f1",
        child_id: "c1",
        parent1_id: "me",
        parent2_id: null,
        parent1_lineage_type: "biological",
        parent2_lineage_type: null,
        household_type: "single_parent",
        notes: null,
        source_ids: [],
        created_at: "",
        updated_at: "",
      } as ChildParentRow,
    ];
    const events = buildLifeTimelineEvents(person, [person, child], couples, cpr);
    const titles = events.map((e) => e.title);
    expect(titles[0]).toContain("Born");
    expect(titles.some((t) => t.includes("Child born"))).toBe(true);
    expect(titles[titles.length - 1]).toContain("Died");
  });
});
