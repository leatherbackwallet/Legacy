import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import type { Database } from "@/types/database";

export type FamilyRole = Database["public"]["Enums"]["family_role"];

export function useFamilyWorkspace(userId: string | undefined) {
  return useQuery({
    queryKey: ["family_workspace", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data: row, error } = await supabase
        .from("family_members")
        .select("id, family_id, role")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!row) return null;
      const { data: fam, error: famErr } = await supabase
        .from("families")
        .select("id, name")
        .eq("id", row.family_id)
        .single();
      if (famErr) throw famErr;
      return {
        membershipId: row.id,
        familyId: row.family_id,
        familyName: fam.name,
        role: row.role as FamilyRole,
      };
    },
  });
}
