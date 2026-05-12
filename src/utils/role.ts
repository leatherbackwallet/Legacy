import type { FamilyRole } from "@/hooks/useFamilyWorkspace";

const rank: Record<FamilyRole, number> = {
  viewer: 1,
  contributor: 2,
  editor: 3,
  family_admin: 4,
  owner: 5,
};

export function canEditTree(role: FamilyRole): boolean {
  return rank[role] >= rank.editor;
}

export function canAddPerson(role: FamilyRole): boolean {
  return rank[role] >= rank.contributor;
}

export function canManageInvites(role: FamilyRole): boolean {
  return role === "owner";
}

/** Owner (superadmin) or designated family admins may change or remove tree links (partners, parents, children). */
export function canManageFamilyRelations(role: FamilyRole): boolean {
  return role === "owner" || role === "family_admin";
}

export function canDeletePerson(role: FamilyRole): boolean {
  return role === "owner";
}
