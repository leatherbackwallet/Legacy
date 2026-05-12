/**
 * Shared “find a person” substring matching for list and tree views.
 */
import type { PersonRow } from "@/types/database";

export function personSearchHaystack(p: PersonRow): string {
  return [
    p.first_name,
    p.middle_name,
    p.last_name,
    p.family_name,
    p.maiden_name,
    p.nickname,
    p.preferred_name,
    p.full_name_display,
    p.phone_number,
    p.email,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** `needleLower` should be trimmed and lowercased; empty means no filter (everyone matches). */
export function personMatchesSearch(p: PersonRow, needleLower: string): boolean {
  if (!needleLower) return true;
  return personSearchHaystack(p).includes(needleLower);
}

/** Returns `null` when search is off (no needle); otherwise ids of people who match. */
export function matchingPersonIdsForNeedle(persons: PersonRow[], needleLower: string): Set<string> | null {
  if (!needleLower) return null;
  const out = new Set<string>();
  for (const p of persons) {
    if (personMatchesSearch(p, needleLower)) out.add(p.id);
  }
  return out;
}
