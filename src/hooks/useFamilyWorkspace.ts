import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import type { Database } from "@/types/database";
import { useUiStore } from "@/stores/uiStore";

export type FamilyRole = Database["public"]["Enums"]["family_role"];

export type FamilyMembership = {
  membershipId: string;
  familyId: string;
  familyName: string;
  role: FamilyRole;
};

/**
 * Loads every workspace the user belongs to; tracks the active one in UI store so the app is not
 * limited to the oldest membership only.
 */
export function useFamilyWorkspace(userId: string | undefined) {
  const activeFamilyId = useUiStore((s) => s.activeFamilyId);
  const setActiveFamilyId = useUiStore((s) => s.setActiveFamilyId);

  const listQuery = useQuery({
    queryKey: ["family_memberships", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("family_members")
        .select("id, family_id, role, created_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      if (!rows?.length) return [];
      const famIds = [...new Set(rows.map((r) => r.family_id))];
      const { data: fams, error: famErr } = await supabase.from("families").select("id, name").in("id", famIds);
      if (famErr) throw famErr;
      const nameBy = new Map((fams ?? []).map((f) => [f.id, f.name as string]));
      return rows.map((row) => ({
        membershipId: row.id,
        familyId: row.family_id,
        familyName: nameBy.get(row.family_id) ?? "Family",
        role: row.role as FamilyRole,
      }));
    },
  });

  useEffect(() => {
    const list = listQuery.data;
    if (!list?.length) return;
    const valid = Boolean(activeFamilyId) && list.some((m) => m.familyId === activeFamilyId);
    if (valid) return;
    if (activeFamilyId) {
      setActiveFamilyId(list[0]!.familyId);
    } else {
      useUiStore.setState({ activeFamilyId: list[0]!.familyId });
    }
  }, [listQuery.data, activeFamilyId, setActiveFamilyId]);

  const active = useMemo(() => {
    const list = listQuery.data;
    if (!list?.length) return null;
    return list.find((m) => m.familyId === activeFamilyId) ?? list[0] ?? null;
  }, [listQuery.data, activeFamilyId]);

  return {
    isLoading: listQuery.isLoading,
    data: active,
    memberships: listQuery.data ?? [],
    switchFamily: setActiveFamilyId,
  };
}
