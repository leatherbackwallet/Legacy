import type { PersonRow } from "@/types/database";

export function displayNameForPerson(p: Pick<PersonRow, "full_name_display" | "preferred_name" | "first_name" | "last_name">): string {
  if (p.full_name_display?.trim()) return p.full_name_display.trim();
  const pref = p.preferred_name?.trim();
  const first = p.first_name?.trim() ?? "";
  const last = p.last_name?.trim() ?? "";
  const core = [pref ?? first, last].filter(Boolean).join(" ");
  return core || "Unnamed";
}
