import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";

export function ActivityPage() {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const familyId = ws.data?.familyId;

  const q = useQuery({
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

  if (ws.isLoading || q.isLoading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>;
  }

  if (!familyId) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-3 p-4 safe-pt safe-pb">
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

  if (q.error) {
    return (
      <p className="p-4 text-sm text-[var(--color-danger)]" role="alert">
        {(q.error as Error).message}
      </p>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-3 p-4 safe-pt safe-pb">
      <h1 className="text-xl font-semibold">Activity</h1>
      <ul className="space-y-2">
        {(q.data ?? []).map((row) => (
          <li
            key={row.id}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm"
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
      {(q.data ?? []).length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No activity yet.</p>
      ) : null}
    </div>
  );
}
