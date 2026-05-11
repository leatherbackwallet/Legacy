import { supabase } from "@/lib/supabaseClient";
import type { Database, Json } from "@/types/database";

type AuditAction = Database["public"]["Enums"]["audit_action"];
type EntityKind = Database["public"]["Enums"]["entity_kind"];

export async function writeAuditLog(input: {
  familyId: string;
  actionType: AuditAction;
  targetType: EntityKind;
  targetId: string;
  beforeJson?: unknown;
  afterJson?: unknown;
}) {
  const { data: userData } = await supabase.auth.getUser();
  const actorId = userData.user?.id ?? null;
  const beforeJson = (input.beforeJson ?? null) as Json | null;
  const afterJson = (input.afterJson ?? null) as Json | null;
  const { error } = await supabase.from("audit_logs").insert({
    family_id: input.familyId,
    actor_id: actorId,
    action_type: input.actionType,
    target_type: input.targetType,
    target_id: input.targetId,
    before_json: beforeJson,
    after_json: afterJson,
  });
  if (error) {
    console.warn("audit log insert failed", error.message);
  }
}
