/** Mirrors Postgres enums in supabase/migrations — keep in sync for forms and RLS expectations. */

export const FAMILY_ROLES = [
  "owner",
  "family_admin",
  "editor",
  "contributor",
  "viewer",
] as const;
export type FamilyRole = (typeof FAMILY_ROLES)[number];

export const COUPLE_TYPES = [
  "married_spouse",
  "unmarried_partner",
  "engaged_partner",
  "former_partner",
  "divorced_partner",
  "separated_partner",
  "widowed_partner",
] as const;
export type CoupleRelationshipType = (typeof COUPLE_TYPES)[number];

export const LINEAGE_TYPES = [
  "biological",
  "adopted",
  "step",
  "guardianship",
  "foster",
  "donor",
  "unknown",
] as const;
export type LineageType = (typeof LINEAGE_TYPES)[number];

export const LIVING_STATUSES = ["living", "deceased", "unknown"] as const;
export type LivingStatus = (typeof LIVING_STATUSES)[number];

/** Stored on persons.gender (lowercase text in DB). */
export const GENDER_OPTIONS = ["male", "female", "other"] as const;
export type GenderOption = (typeof GENDER_OPTIONS)[number];

export const VISIBILITY_LEVELS = [
  "family",
  "admin_only",
  "private_creator",
  "hidden_living",
] as const;
export type VisibilityLevel = (typeof VISIBILITY_LEVELS)[number];
