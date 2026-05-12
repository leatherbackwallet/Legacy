import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { FAMILY_ROLES, type FamilyRole } from "@/constants/domain";
import { supabase } from "@/lib/supabaseClient";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { useUiStore } from "@/stores/uiStore";
const ASSIGNABLE_MEMBER_ROLES = FAMILY_ROLES.filter((r) => r !== "owner");

function shortUser(id: string): string {
  return `…${id.slice(-6)}`;
}

export function SettingsPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const familyId = ws.data?.familyId;
  const isOwner = ws.data?.role === "owner";

  const membersQ = useQuery({
    queryKey: ["family_members_list", familyId],
    enabled: Boolean(familyId) && isOwner,
    queryFn: async () => {
      const { data, error: err } = await supabase
        .from("family_members")
        .select("id, user_id, role")
        .eq("family_id", familyId as string)
        .order("created_at", { ascending: true });
      if (err) throw err;
      return data ?? [];
    },
  });

  const updateMemberRole = useMutation({
    mutationFn: async (input: { membershipId: string; role: FamilyRole }) => {
      const { error } = await supabase.from("family_members").update({ role: input.role }).eq("id", input.membershipId);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_members_list", familyId] });
      await qc.invalidateQueries({ queryKey: ["family_memberships"] });
    },
  });

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 px-3 safe-pt safe-pb sm:px-4">
      <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text)]">Settings</h1>
      {ws.data?.role === "owner" && ws.data.familyId ? (
        <Card className="space-y-2 border-[oklch(0.62_0.18_25_/_0.35)]">
          <h2 className="text-sm font-semibold tracking-tight text-[var(--color-text)]">Workspace admin panel</h2>
          <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
            Owner-only back office: every member, pending edit requests, active grants, full people list, invites, and
            audit.
          </p>
          <Link
            to="/admin"
            className="focus-ring mt-1 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 text-sm font-medium text-[var(--color-accent-foreground)] transition-opacity hover:opacity-90"
          >
            Open admin panel
          </Link>
        </Card>
      ) : null}
      {ws.memberships.length > 1 && ws.data ? (
        <Card className="space-y-2">
          <h2 className="text-sm font-medium">Active workspace</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            You belong to more than one family workspace. Choose which one the tree and lists use.
          </p>
          <Select
            className="w-full"
            value={ws.data.familyId}
            onChange={(e) => {
              const id = e.target.value;
              if (id) ws.switchFamily(id);
            }}
          >
            {ws.memberships.map((m) => (
              <option key={m.familyId} value={m.familyId}>
                {m.familyName}
              </option>
            ))}
          </Select>
        </Card>
      ) : null}
      {familyId && isOwner ? (
        <Card className="space-y-3">
          <h2 className="text-sm font-medium text-[var(--color-text)]">Members &amp; roles</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Only you (owner) can change roles. Choose one or more <strong className="text-[var(--color-text)]">Family admin</strong>{" "}
            accounts: they can edit or remove partner and parent–child links like you, but cannot manage invites or
            transfer ownership.
          </p>
          {membersQ.isLoading ? (
            <p className="text-xs text-[var(--color-text-muted)]">Loading members…</p>
          ) : membersQ.error ? (
            <p className="text-xs text-[var(--color-danger)]">{(membersQ.error as Error).message}</p>
          ) : (
            <ul className="space-y-2">
              {(membersQ.data ?? []).map((row) => {
                const isRowOwner = row.role === "owner";
                const isSelf = row.user_id === user?.id;
                return (
                  <li
                    key={row.id}
                    className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)]/80 bg-[var(--color-surface-0)] p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[var(--color-text-muted)]">{shortUser(row.user_id)}</p>
                      {isSelf ? (
                        <p className="text-xs text-[var(--color-text-muted)]">You</p>
                      ) : null}
                    </div>
                    {isRowOwner ? (
                      <span className="shrink-0 text-xs font-medium text-[var(--color-text)]">Superadmin (owner)</span>
                    ) : (
                      <Select
                        className="!min-h-10 max-w-full sm:max-w-[14rem]"
                        value={row.role}
                        disabled={updateMemberRole.isPending}
                        onChange={(e) => {
                          const next = e.target.value as FamilyRole;
                          if (next === row.role || next === "owner") return;
                          updateMemberRole.mutate({ membershipId: row.id, role: next });
                        }}
                      >
                        {ASSIGNABLE_MEMBER_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r === "family_admin" ? "Family admin (tree links)" : r.replaceAll("_", " ")}
                          </option>
                        ))}
                      </Select>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {updateMemberRole.isError ? (
            <p className="text-xs text-[var(--color-danger)]">{(updateMemberRole.error as Error).message}</p>
          ) : null}
        </Card>
      ) : null}
      <p className="text-sm text-[var(--color-text-muted)]">
        <Link className="text-[var(--color-accent)] underline" to="/lines">
          Family lines
        </Link>{" "}
        — named branches (e.g. different surnames) inside this workspace.
      </p>
      <Card className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight text-[var(--color-text)]">Appearance</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={theme === "dark" ? "primary" : "secondary"} onClick={() => setTheme("dark")}>
            Dark
          </Button>
          <Button type="button" variant={theme === "light" ? "primary" : "secondary"} onClick={() => setTheme("light")}>
            Light
          </Button>
        </div>
      </Card>
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={async () => {
          await supabase.auth.signOut();
          nav("/login", { replace: true });
        }}
      >
        Sign out
      </Button>
    </div>
  );
}
