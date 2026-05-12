/**
 * Owner review UI for a single per-person edit/delete access request (shared by Activity and workspace admin).
 */
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import type { PendingPersonEditRequestListItem } from "@/hooks/usePersonEditAccess";
import { supabase } from "@/lib/supabaseClient";

export function requestPersonLabel(row: PendingPersonEditRequestListItem): string {
  const p = row.persons;
  if (!p) return "Unknown person";
  const a = [p.first_name?.trim(), p.last_name?.trim()].filter(Boolean).join(" ");
  return a.length > 0 ? a : "Unknown person";
}

export function PendingAccessRequestRow({
  row,
  familyId,
}: {
  row: PendingPersonEditRequestListItem;
  familyId: string;
}) {
  const qc = useQueryClient();
  const [grantEdit, setGrantEdit] = useState(row.request_edit);
  const [grantDelete, setGrantDelete] = useState(row.request_delete);

  const reviewMutation = useMutation({
    mutationFn: async (approve: boolean) => {
      const { error } = await supabase.rpc("review_person_edit_request", {
        p_request_id: row.id,
        p_approve: approve,
        p_grant_edit: approve ? grantEdit : false,
        p_grant_delete: approve ? grantDelete : false,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["person_edit_access_requests"] });
      await qc.invalidateQueries({ queryKey: ["person_edit_grants"] });
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
    },
  });

  const shortRequester = row.requester_id.slice(0, 8);

  return (
    <li className="space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2">
        <span className="font-medium text-[var(--color-text)]">{requestPersonLabel(row)}</span>
        <time className="text-[var(--color-text-muted)]" dateTime={row.created_at}>
          {new Date(row.created_at).toLocaleString()}
        </time>
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">
        Requester: …{shortRequester} · wants{" "}
        {[row.request_edit ? "edit" : null, row.request_delete ? "delete" : null].filter(Boolean).join(" + ") || "—"}
      </p>
      {row.message ? <p className="text-xs text-[var(--color-text)]">&ldquo;{row.message}&rdquo;</p> : null}
      <div className="flex flex-wrap gap-3 border-t border-[var(--color-border)] pt-2 text-xs">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={grantEdit} onChange={(e) => setGrantEdit(e.target.checked)} />
          Grant edit
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={grantDelete} onChange={(e) => setGrantDelete(e.target.checked)} />
          Grant delete
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="primary"
          className="!min-h-8 text-xs"
          disabled={reviewMutation.isPending || (grantEdit === false && grantDelete === false)}
          onClick={() => reviewMutation.mutate(true)}
        >
          {reviewMutation.isPending ? "Saving…" : "Approve"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="!min-h-8 text-xs"
          disabled={reviewMutation.isPending}
          onClick={() => reviewMutation.mutate(false)}
        >
          Reject
        </Button>
      </div>
      {reviewMutation.isError ? (
        <p className="text-xs text-[var(--color-danger)]">{(reviewMutation.error as Error).message}</p>
      ) : null}
    </li>
  );
}
