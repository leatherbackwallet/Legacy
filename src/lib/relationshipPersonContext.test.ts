import { describe, expect, it } from "vitest";
import { personContextPatchForLink } from "@/lib/relationshipPersonContext";
import type { PersonRow } from "@/types/database";

const row = (overrides: Partial<PersonRow>): Pick<PersonRow, "primary_branch_id" | "family_name"> => ({
  primary_branch_id: null,
  family_name: null,
  ...overrides,
});

describe("personContextPatchForLink", () => {
  it("fills branch and clan from focus when target is empty", () => {
    const patch = personContextPatchForLink({
      target: row({}),
      focus: row({ primary_branch_id: "b1", family_name: "Smith" }),
    });
    expect(patch).toEqual({ primary_branch_id: "b1", family_name: "Smith" });
  });

  it("prefers modal clan over focus when target clan is empty", () => {
    const patch = personContextPatchForLink({
      target: row({ primary_branch_id: "b0" }),
      focus: row({ primary_branch_id: "b1", family_name: "Smith" }),
      preferredFamilyName: "Jones",
    });
    expect(patch).toEqual({ family_name: "Jones" });
  });

  it("does not overwrite existing target clan or branch", () => {
    expect(
      personContextPatchForLink({
        target: row({ primary_branch_id: "x", family_name: "Lee" }),
        focus: row({ primary_branch_id: "b1", family_name: "Smith" }),
        preferredFamilyName: "Jones",
      }),
    ).toBeNull();
  });

  it("returns null when nothing to fill", () => {
    expect(
      personContextPatchForLink({
        target: row({ primary_branch_id: "x", family_name: "Lee" }),
        focus: row({}),
      }),
    ).toBeNull();
  });
});
