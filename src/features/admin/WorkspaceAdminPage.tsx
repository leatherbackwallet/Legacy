/**
 * Owner-only workspace control center: members, access requests, grants, people, invites, audit.
 */
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { PendingAccessRequestRow } from "@/features/admin/pendingAccessRequestRow";
import { FAMILY_ROLES, type FamilyRole } from "@/constants/domain";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyData } from "@/hooks/useFamilyData";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { usePendingPersonEditRequestsForOwner } from "@/hooks/usePersonEditAccess";
import { displayNameForPerson } from "@/lib/displayName";
import { supabase } from "@/lib/supabaseClient";
import type { PersonEditGrantRow } from "@/types/database";
import { useUiStore } from "@/stores/uiStore";

const ASSIGNABLE_MEMBER_ROLES = FAMILY_ROLES.filter((r) => r !== "owner");

function shortUser(id: string): string {
  return `…${id.slice(-6)}`;
}

export function WorkspaceAdminPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const familyId = ws.data!.familyId;
  const familyName = ws.data!.familyName;
  const setSelectedPersonId = useUiStore((s) => s.setSelectedPersonId);

  const data = useFamilyData(familyId);
  const persons = useMemo(() => data.data?.persons ?? [], [data.data?.persons]);
  const [peopleFilter, setPeopleFilter] = useState("");

  const pendingList = usePendingPersonEditRequestsForOwner(familyId, true);

  const membersQ = useQuery({
    queryKey: ["family_members_list", familyId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("family_members")
        .select("id, user_id, role, created_at")
        .eq("family_id", familyId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return rows ?? [];
    },
  });

  const grantsQ = useQuery({
    queryKey: ["person_edit_grants", "admin_list", familyId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("person_edit_grants")
        .select("id, user_id, person_id, can_edit, can_delete, granted_at, revoked_at, expires_at")
        .eq("family_id", familyId)
        .is("revoked_at", null)
        .order("granted_at", { ascending: false });
      if (error) throw error;
      return (rows ?? []) as PersonEditGrantRow[];
    },
  });

  const invitesQ = useQuery({
    queryKey: ["invitations", familyId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("invitations")
        .select("*")
        .eq("family_id", familyId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return rows ?? [];
    },
  });

  const auditQ = useQuery({
    queryKey: ["audit_logs", familyId, "admin"],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("family_id", familyId)
        .order("created_at", { ascending: false })
        .limit(80);
      if (error) throw error;
      return rows ?? [];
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

  const removeMember = useMutation({
    mutationFn: async (membershipId: string) => {
      const { error } = await supabase.from("family_members").delete().eq("id", membershipId);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_members_list", familyId] });
      await qc.invalidateQueries({ queryKey: ["family_memberships"] });
    },
  });

  const revokeGrant = useMutation({
    mutationFn: async (grantId: string) => {
      const { error } = await supabase
        .from("person_edit_grants")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", grantId);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["person_edit_grants"] });
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
    },
  });

  const filteredPeople = useMemo(() => {
    const n = peopleFilter.trim().toLowerCase();
    if (!n) return persons;
    return persons.filter((p) => displayNameForPerson(p).toLowerCase().includes(n) || p.id.toLowerCase().includes(n));
  }, [persons, peopleFilter]);

  const pendingInvites = useMemo(
    () => (invitesQ.data ?? []).filter((i) => i.status === "pending"),
    [invitesQ.data],
  );

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  if (data.isLoading || membersQ.isLoading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading workspace…</p>;
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 safe-pt safe-pb">
      <header className="space-y-1 border-b border-[var(--color-border)] pb-4">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-danger)]">Owner only</p>
        <h1 className="text-xl font-semibold text-[var(--color-text)]">Workspace admin</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          {familyName} · full control for members, access requests, per-person grants, roster, invites, and audit.
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="button" variant="secondary" className="!min-h-9 text-xs" onClick={() => nav("/settings")}>
            ← Settings
          </Button>
          <Link
            to="/"
            className="focus-ring inline-flex min-h-9 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 text-xs font-medium text-[var(--color-text)]"
          >
            Tree
          </Link>
          <Link
            to="/invites"
            className="focus-ring inline-flex min-h-9 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 text-xs font-medium text-[var(--color-text)]"
          >
            Invites page
          </Link>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm">
          <p className="text-[var(--color-text-muted)]">Members</p>
          <p className="text-2xl font-semibold text-[var(--color-text)]">{membersQ.data?.length ?? "—"}</p>
        </div>
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm">
          <p className="text-[var(--color-text-muted)]">People</p>
          <p className="text-2xl font-semibold text-[var(--color-text)]">{persons.length}</p>
        </div>
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm">
          <p className="text-[var(--color-text-muted)]">Pending requests</p>
          <p className="text-2xl font-semibold text-[var(--color-text)]">{pendingList.data?.length ?? 0}</p>
        </div>
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm">
          <p className="text-[var(--color-text-muted)]">Pending invites</p>
          <p className="text-2xl font-semibold text-[var(--color-text)]">{pendingInvites.length}</p>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Access requests</h2>
        {pendingList.isLoading ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
        ) : pendingList.error ? (
          <p className="text-sm text-[var(--color-danger)]">{(pendingList.error as Error).message}</p>
        ) : (pendingList.data ?? []).length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No pending edit/delete requests.</p>
        ) : (
          <ul className="space-y-2">
            {(pendingList.data ?? []).map((row) => (
              <PendingAccessRequestRow key={row.id} row={row} familyId={familyId} />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Active per-person grants</h2>
        {grantsQ.isLoading ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
        ) : grantsQ.error ? (
          <p className="text-sm text-[var(--color-danger)]">{(grantsQ.error as Error).message}</p>
        ) : (grantsQ.data ?? []).length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No active grants.</p>
        ) : (
          <ul className="space-y-2">
            {(grantsQ.data ?? []).map((g) => {
              const subject = persons.find((p) => p.id === g.person_id);
              const label = subject ? displayNameForPerson(subject) : g.person_id.slice(0, 8);
              return (
                <li
                  key={g.id}
                  className="flex flex-col gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-[var(--color-text)]">{label}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      User {shortUser(g.user_id)} · edit {g.can_edit ? "yes" : "no"} · delete {g.can_delete ? "yes" : "no"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="!min-h-9 shrink-0 text-xs"
                    disabled={revokeGrant.isPending}
                    onClick={() => {
                      if (window.confirm("Revoke this grant?")) revokeGrant.mutate(g.id);
                    }}
                  >
                    Revoke
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Members &amp; roles</h2>
        {membersQ.error ? (
          <p className="text-sm text-[var(--color-danger)]">{(membersQ.error as Error).message}</p>
        ) : (
          <ul className="space-y-2">
            {(membersQ.data ?? []).map((row) => {
              const isRowOwner = row.role === "owner";
              const isSelf = row.user_id === user?.id;
              return (
                <li
                  key={row.id}
                  className="flex flex-col gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-mono text-xs text-[var(--color-text-muted)]">{shortUser(row.user_id)}</p>
                    {isSelf ? <p className="text-xs text-[var(--color-text-muted)]">You</p> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isRowOwner ? (
                      <span className="text-xs font-medium text-[var(--color-text)]">Superadmin (owner)</span>
                    ) : (
                      <>
                        <Select
                          className="!min-h-10 min-w-[12rem] max-w-full"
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
                              {r === "family_admin" ? "family_admin (tree links)" : r}
                            </option>
                          ))}
                        </Select>
                        {!isSelf ? (
                          <Button
                            type="button"
                            variant="destructive"
                            className="!min-h-10 text-xs"
                            disabled={removeMember.isPending}
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Remove this member from the workspace? They will lose access immediately.",
                                )
                              ) {
                                removeMember.mutate(row.id);
                              }
                            }}
                          >
                            Remove
                          </Button>
                        ) : null}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {updateMemberRole.isError ? (
          <p className="text-xs text-[var(--color-danger)]">{(updateMemberRole.error as Error).message}</p>
        ) : null}
        {removeMember.isError ? (
          <p className="text-xs text-[var(--color-danger)]">{(removeMember.error as Error).message}</p>
        ) : null}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">All people</h2>
        <Input
          value={peopleFilter}
          onChange={(e) => setPeopleFilter(e.target.value)}
          placeholder="Filter by name or id…"
          className="max-w-md"
        />
        <div className="max-h-[min(60vh,28rem)] overflow-auto rounded-lg border border-[var(--color-border)]">
          <table className="w-full min-w-[20rem] border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-[var(--color-surface-2)] text-xs uppercase text-[var(--color-text-muted)]">
              <tr>
                <th className="border-b border-[var(--color-border)] px-2 py-2">Name</th>
                <th className="border-b border-[var(--color-border)] px-2 py-2">Id</th>
                <th className="border-b border-[var(--color-border)] px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {filteredPeople.map((p) => (
                <tr key={p.id} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="px-2 py-1.5 text-[var(--color-text)]">{displayNameForPerson(p)}</td>
                  <td className="px-2 py-1.5 font-mono text-[10px] text-[var(--color-text-muted)]">{p.id.slice(0, 8)}…</td>
                  <td className="px-2 py-1.5 text-right">
                    <Button
                      type="button"
                      variant="secondary"
                      className="!min-h-8 px-2 text-xs"
                      onClick={() => {
                        setSelectedPersonId(p.id);
                        nav("/");
                      }}
                    >
                      Open on tree
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Invitations</h2>
        {invitesQ.isLoading ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
        ) : invitesQ.error ? (
          <p className="text-sm text-[var(--color-danger)]">{(invitesQ.error as Error).message}</p>
        ) : (invitesQ.data ?? []).length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No invitations yet.</p>
        ) : (
          <ul className="space-y-2">
            {(invitesQ.data ?? []).map((i) => {
              const link = `${baseUrl}/invite/${i.invite_token}`;
              return (
                <li
                  key={i.id}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm"
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <span>{i.email_or_phone}</span>
                    <span className="text-[var(--color-text-muted)]">
                      {i.role} · {i.status}
                    </span>
                  </div>
                  {i.status === "pending" ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="mt-2 !min-h-8 text-xs"
                      onClick={() => void navigator.clipboard.writeText(link)}
                    >
                      Copy invite link
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">Recent audit</h2>
        {auditQ.isLoading ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
        ) : auditQ.error ? (
          <p className="text-sm text-[var(--color-danger)]">{(auditQ.error as Error).message}</p>
        ) : (
          <ul className="max-h-[min(50vh,20rem)] space-y-1 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-2 text-xs">
            {(auditQ.data ?? []).map((row) => (
              <li key={row.id} className="flex justify-between gap-2 border-b border-[var(--color-border)] py-1 last:border-0">
                <span className="capitalize text-[var(--color-text)]">{row.action_type.replaceAll("_", " ")}</span>
                <time className="shrink-0 text-[var(--color-text-muted)]" dateTime={row.created_at}>
                  {new Date(row.created_at).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
