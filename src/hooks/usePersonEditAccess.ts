/**
 * Per-person edit grants for non-owners: active grant row, pending request, and owner-scoped counts/lists.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import type { FamilyRole } from "@/hooks/useFamilyWorkspace";
import type { PersonEditAccessRequestRow, PersonEditGrantRow } from "@/types/database";

function grantIsActive(g: PersonEditGrantRow): boolean {
  if (g.revoked_at) return false;
  if (g.expires_at && new Date(g.expires_at) <= new Date()) return false;
  return true;
}

type PersonEditAccessArgs = {
  familyId: string | undefined;
  userId: string | undefined;
  personId: string | null | undefined;
  role: FamilyRole | undefined;
  /** When false, skip fetching (sheet closed). */
  enabled: boolean;
};

export function usePersonEditAccess({ familyId, userId, personId, role, enabled }: PersonEditAccessArgs) {
  const isOwner = role === "owner";
  const shouldFetch = Boolean(enabled && familyId && userId && personId && !isOwner);

  const grantQuery = useQuery({
    queryKey: ["person_edit_grants", "mine", familyId, userId, personId],
    enabled: shouldFetch,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("person_edit_grants")
        .select("*")
        .eq("family_id", familyId!)
        .eq("user_id", userId!)
        .eq("person_id", personId!)
        .is("revoked_at", null)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return grantIsActive(data as PersonEditGrantRow) ? (data as PersonEditGrantRow) : null;
    },
  });

  const pendingQuery = useQuery({
    queryKey: ["person_edit_access_requests", "pending_mine", familyId, userId, personId],
    enabled: shouldFetch,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("person_edit_access_requests")
        .select("id, request_edit, request_delete, created_at")
        .eq("family_id", familyId!)
        .eq("requester_id", userId!)
        .eq("person_id", personId!)
        .eq("status", "pending")
        .maybeSingle();
      if (error) throw error;
      return data as Pick<PersonEditAccessRequestRow, "id" | "request_edit" | "request_delete" | "created_at"> | null;
    },
  });

  return {
    isOwner,
    activeGrant: isOwner ? null : grantQuery.data,
    pendingRequest: isOwner ? null : pendingQuery.data,
    isLoading: shouldFetch && (grantQuery.isLoading || pendingQuery.isLoading),
  };
}

export function usePendingPersonEditRequestCount(familyId: string | undefined, isOwner: boolean) {
  return useQuery({
    queryKey: ["person_edit_access_requests", "pending_count", familyId],
    enabled: Boolean(familyId && isOwner),
    queryFn: async () => {
      const { count, error } = await supabase
        .from("person_edit_access_requests")
        .select("id", { count: "exact", head: true })
        .eq("family_id", familyId!)
        .eq("status", "pending");
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export type PendingPersonEditRequestListItem = PersonEditAccessRequestRow & {
  persons: { first_name: string; last_name: string; family_name: string | null } | null;
};

export function usePendingPersonEditRequestsForOwner(familyId: string | undefined, isOwner: boolean) {
  return useQuery({
    queryKey: ["person_edit_access_requests", "pending_list", familyId],
    enabled: Boolean(familyId && isOwner),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("person_edit_access_requests")
        .select(
          "id, family_id, person_id, requester_id, request_edit, request_delete, message, status, created_at, persons:person_id ( first_name, last_name, family_name )",
        )
        .eq("family_id", familyId!)
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PendingPersonEditRequestListItem[];
    },
  });
}
