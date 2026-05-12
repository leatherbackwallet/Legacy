/**
 * When linking an existing person into the tree (child, parent, sibling, partner),
 * fill missing lineage context from the focus person so clan and branch are not left empty.
 */
import type { PersonRow } from "@/types/database";

export type PersonContextLinkInput = {
  target: Pick<PersonRow, "primary_branch_id" | "family_name">;
  focus: Pick<PersonRow, "primary_branch_id" | "family_name">;
  /** Modal clan field; wins over focus.family_name when filling an empty target */
  preferredFamilyName?: string | null;
};

export type PersonContextPatch = {
  primary_branch_id?: string;
  family_name?: string;
};

export function personContextPatchForLink(input: PersonContextLinkInput): PersonContextPatch | null {
  const patch: PersonContextPatch = {};
  const focusBranch = input.focus.primary_branch_id;
  if (!input.target.primary_branch_id && focusBranch) {
    patch.primary_branch_id = focusBranch;
  }
  const clanFromModal = input.preferredFamilyName?.trim();
  const clanFromFocus = input.focus.family_name?.trim() ?? "";
  const clanToFill = clanFromModal || clanFromFocus;
  if (!input.target.family_name?.trim() && clanToFill) {
    patch.family_name = clanToFill;
  }
  return Object.keys(patch).length > 0 ? patch : null;
}
