import { describe, expect, it } from "vitest";
import { buildFocusLayout, mergeMainLayoutWithFloating } from "@/features/tree/buildLayout";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

const p = (id: string, first: string, last = "X"): PersonRow =>
  ({
    id,
    family_id: "f1",
    first_name: first,
    last_name: last,
    primary_branch_id: null,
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
  }) as PersonRow;

const cpr = (child: string, p1: string, p2: string | null): ChildParentRow =>
  ({
    id: `cpr-${child}`,
    family_id: "f1",
    child_id: child,
    parent1_id: p1,
    parent2_id: p2,
    parent1_lineage_type: "biological",
    parent2_lineage_type: p2 ? "biological" : null,
    household_type: p2 ? "nuclear" : "single_parent",
    notes: null,
    source_ids: [],
    created_at: "",
    updated_at: "",
  }) as ChildParentRow;

const couple = (id: string, a: string, b: string): CoupleRow =>
  ({
    id,
    family_id: "f1",
    person1_id: a < b ? a : b,
    person2_id: a < b ? b : a,
    relationship_type: "married_spouse",
    start_date: null,
    end_date: null,
    place: null,
    status: "active",
    notes: null,
    source_ids: [],
    created_at: "",
    updated_at: "",
  }) as CoupleRow;

describe("buildFocusLayout", () => {
  it("places full siblings in the center row and links parents to each sibling", () => {
    const me = p("me", "Me");
    const bro = p("bro", "Bro");
    const pa = p("pa", "Dad");
    const mo = p("mo", "Mom");
    const persons = [me, bro, pa, mo];
    const cprs = [cpr("me", "pa", "mo"), cpr("bro", "pa", "mo")];
    const { nodes, edges } = buildFocusLayout("me", persons, [], cprs);
    const nodeIds = nodes.map((n) => n.id).sort();
    expect(nodeIds).toContain("bro");
    expect(nodeIds).toContain("me");
    expect(edges.some((e) => e.id === "pc-pa-bro")).toBe(true);
    expect(edges.some((e) => e.id === "pc-mo-bro")).toBe(true);
  });

  it("shows partner beside focus when an active couple exists", () => {
    const me = p("me", "Me");
    const partner = p("par", "Pat");
    const persons = [me, partner];
    const couples = [couple("c1", "me", "par")];
    const { nodes, edges } = buildFocusLayout("me", persons, couples, []);
    expect(nodes.map((n) => n.id).sort()).toEqual(["me", "par"]);
    expect(edges.some((e) => e.source === "me" && e.target === "par")).toBe(true);
  });

  it("adds a grandparent row and co-parent dashed edge when parents share a child but have no couple row", () => {
    const gp = p("gp", "Grandpa");
    const pa = p("pa", "Dad");
    const mo = p("mo", "Mom");
    const me = p("me", "Me");
    const persons = [gp, pa, mo, me];
    const cprs = [cpr("pa", "gp", null), cpr("me", "pa", "mo")];
    const { nodes, edges } = buildFocusLayout("me", persons, [], cprs);
    expect(nodes.some((n) => n.id === "gp")).toBe(true);
    expect(edges.some((e) => e.id.startsWith("gpc-"))).toBe(true);
    expect(edges.some((e) => e.id === "parents-implied-pa-mo")).toBe(true);
  });

  it("mergeMainLayoutWithFloating adds dashed-side nodes without new edges", () => {
    const me = p("me", "Me");
    const solo = p("solo", "Solo");
    const persons = [me, solo];
    const main = buildFocusLayout("me", persons, [], []);
    const byId = new Map(persons.map((x) => [x.id, x]));
    const merged = mergeMainLayoutWithFloating(main, ["solo"], byId);
    expect(merged.nodes.some((n) => n.id === "solo")).toBe(true);
    expect(merged.edges.length).toBe(main.edges.length);
    const soloNode = merged.nodes.find((n) => n.id === "solo");
    expect(soloNode?.data).toMatchObject({ floating: true });
  });
});
