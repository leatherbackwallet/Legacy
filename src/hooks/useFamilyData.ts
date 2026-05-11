import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

export function useFamilyData(familyId: string | undefined) {
  return useQuery({
    queryKey: ["family_data", familyId],
    enabled: Boolean(familyId),
    queryFn: async () => {
      if (!familyId) throw new Error("missing family");
      const [personsRes, couplesRes, cprRes] = await Promise.all([
        supabase.from("persons").select("*").eq("family_id", familyId).order("last_name"),
        supabase.from("couple_relationships").select("*").eq("family_id", familyId),
        supabase.from("child_parent_relationships").select("*").eq("family_id", familyId),
      ]);
      if (personsRes.error) throw personsRes.error;
      if (couplesRes.error) throw couplesRes.error;
      if (cprRes.error) throw cprRes.error;
      return {
        persons: (personsRes.data ?? []) as PersonRow[],
        couples: (couplesRes.data ?? []) as CoupleRow[],
        childParents: (cprRes.data ?? []) as ChildParentRow[],
      };
    },
  });
}
