/**
 * Workspace activity (audit) and owner notifications for per-person edit access requests.
 */
import { useCallback } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PendingAccessRequestRow } from "@/features/admin/pendingAccessRequestRow";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { usePendingPersonEditRequestsForOwner } from "@/hooks/usePersonEditAccess";
import { supabase } from "@/lib/supabaseClient";

export function ActivityPage() {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const familyId = ws.data?.familyId;
  const isOwner = ws.data?.role === "owner";
  const qc = useQueryClient();

  const pendingList = usePendingPersonEditRequestsForOwner(familyId, Boolean(isOwner));

  const auditQuery = useQuery({
    queryKey: ["audit_logs", familyId],
    enabled: Boolean(familyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("family_id", familyId as string)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  const onRefreshNotifications = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["person_edit_access_requests"] });
  }, [qc]);

  if (ws.isLoading || auditQuery.isLoading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>;
  }

  if (!familyId) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-3 px-3 safe-pt safe-pb sm:px-4">
        <h1 className="text-xl font-semibold">Activity</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Activity appears after you create a workspace on the{" "}
          <Link className="text-[var(--color-accent)] underline" to="/">
            Tree
          </Link>{" "}
          tab.
        </p>
      </div>
    );
  }

  if (auditQuery.error) {
    return (
      <p className="p-4 text-sm text-[var(--color-danger)]" role="alert">
        {(auditQuery.error as Error).message}
      </p>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5 px-3 safe-pt safe-pb sm:px-4">
      {isOwner ? (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-semibold tracking-tight text-[var(--color-text)]">Notifications</h1>
            <Button type="button" variant="secondary" className="!min-h-8 text-xs" onClick={onRefreshNotifications}>
              Refresh
            </Button>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            When members request permission to edit or delete someone, you can approve with specific grants here. For a
            full owner dashboard, open{" "}
            <Link className="text-[var(--color-accent)] underline" to="/admin">
              Workspace admin
            </Link>
            .
          </p>
          {pendingList.isLoading ? (
            <p className="text-sm text-[var(--color-text-muted)]">Loading requests…</p>
          ) : pendingList.error ? (
            <p className="text-sm text-[var(--color-danger)]">{(pendingList.error as Error).message}</p>
          ) : (
            <ul className="space-y-2">
              {(pendingList.data ?? []).map((row) => (
                <PendingAccessRequestRow key={row.id} row={row} familyId={familyId} />
              ))}
            </ul>
          )}
          {(pendingList.data ?? []).length === 0 && !pendingList.isLoading ? (
            <p className="text-sm text-[var(--color-text-muted)]">No pending access requests.</p>
          ) : null}
        </Card>
      ) : null}

      <Card padding={false} className="space-y-3 p-4">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--color-text)]">Activity</h2>
        <ul className="space-y-2">
          {(auditQuery.data ?? []).map((row) => (
            <li
              key={row.id}
              className="rounded-xl border border-[var(--color-border)]/80 bg-[var(--color-surface-0)] p-3 text-sm"
            >
              <div className="flex justify-between gap-2">
                <span className="font-medium capitalize">{row.action_type.replaceAll("_", " ")}</span>
                <time className="text-[var(--color-text-muted)]" dateTime={row.created_at}>
                  {new Date(row.created_at).toLocaleString()}
                </time>
              </div>
              <p className="mt-1 text-[var(--color-text-muted)]">
                {row.target_type} · {row.target_id.slice(0, 8)}…
              </p>
            </li>
          ))}
        </ul>
        {(auditQuery.data ?? []).length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No activity yet.</p>
        ) : null}
      </Card>
    </div>
  );
}
