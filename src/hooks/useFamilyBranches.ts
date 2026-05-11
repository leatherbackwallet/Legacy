import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import type { FamilyBranchMemberRow, FamilyBranchRow } from "@/types/database";

export function useFamilyBranches(familyId: string | undefined) {
  return useQuery({
    queryKey: ["family_branches", familyId],
    enabled: Boolean(familyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("family_branches")
        .select("*")
        .eq("family_id", familyId as string)
        .order("name");
      if (error) throw error;
      return (data ?? []) as FamilyBranchRow[];
    },
  });
}

export function useFamilyBranchMembers(familyId: string | undefined) {
  return useQuery({
    queryKey: ["family_branch_members", familyId],
    enabled: Boolean(familyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("family_branch_members")
        .select("*")
        .eq("family_id", familyId as string);
      if (error) throw error;
      return (data ?? []) as FamilyBranchMemberRow[];
    },
  });
}

export function useMyBranchRestriction(familyId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ["my_branch_restriction", familyId, userId],
    enabled: Boolean(familyId) && Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("family_branch_members")
        .select("branch_id")
        .eq("family_id", familyId as string)
        .eq("user_id", userId as string);
      if (error) throw error;
      return (data ?? []).map((r) => r.branch_id);
    },
  });
}
