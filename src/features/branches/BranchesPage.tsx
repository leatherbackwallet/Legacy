/**
 * Named lineages within one workspace: create branches and (owner) assign users to a branch
 * so they may only add/edit people tagged with that branch.
 */
import { Link } from "react-router-dom";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { supabase } from "@/lib/supabaseClient";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyBranchMembers, useFamilyBranches } from "@/hooks/useFamilyBranches";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { canEditTree } from "@/utils/role";
import type { FamilyRole } from "@/hooks/useFamilyWorkspace";

function shortUser(id: string): string {
  return `…${id.slice(-6)}`;
}

export function BranchesPage() {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const familyId = ws.data?.familyId;
  const role = ws.data?.role ?? ("viewer" as FamilyRole);
  const branchesQ = useFamilyBranches(familyId);
  const membersQ = useFamilyBranchMembers(familyId);
  const qc = useQueryClient();
  const [newName, setNewName] = useState("");
  const [pickUser, setPickUser] = useState("");
  const [pickBranch, setPickBranch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const fmList = useQuery({
    queryKey: ["family_members_list", familyId],
    enabled: Boolean(familyId),
    queryFn: async () => {
      const { data, error: err } = await supabase
        .from("family_members")
        .select("id, user_id, role")
        .eq("family_id", familyId as string);
      if (err) throw err;
      return data ?? [];
    },
  });

  const invalidate = async () => {
    await qc.invalidateQueries({ queryKey: ["family_branches", familyId] });
    await qc.invalidateQueries({ queryKey: ["family_branch_members", familyId] });
    await qc.invalidateQueries({ queryKey: ["my_branch_restriction", familyId, user?.id] });
  };

  const addBranch = useMutation({
    mutationFn: async (name: string) => {
      if (!familyId) throw new Error("No family");
      const { error: err } = await supabase.from("family_branches").insert({ family_id: familyId, name });
      if (err) throw err;
    },
    onSuccess: () => void invalidate(),
    onError: (e: Error) => setError(e.message),
  });

  const delBranch = useMutation({
    mutationFn: async (id: string) => {
      const { error: err } = await supabase.from("family_branches").delete().eq("id", id);
      if (err) throw err;
    },
    onSuccess: () => void invalidate(),
    onError: (e: Error) => setError(e.message),
  });

  const addBranchMember = useMutation({
    mutationFn: async (input: { branchId: string; userId: string }) => {
      if (!familyId) throw new Error("No family");
      const { error: err } = await supabase.from("family_branch_members").insert({
        family_id: familyId,
        branch_id: input.branchId,
        user_id: input.userId,
      });
      if (err) throw err;
    },
    onSuccess: () => void invalidate(),
    onError: (e: Error) => setError(e.message),
  });

  const delBranchMember = useMutation({
    mutationFn: async (id: string) => {
      const { error: err } = await supabase.from("family_branch_members").delete().eq("id", id);
      if (err) throw err;
    },
    onSuccess: () => void invalidate(),
    onError: (e: Error) => setError(e.message),
  });

  const branches = branchesQ.data ?? [];
  const branchMembers = membersQ.data ?? [];
  const isOwner = role === "owner";

  if (ws.isLoading || branchesQ.isLoading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>;
  }

  if (!familyId) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-3 p-4 safe-pt safe-pb">
        <h1 className="text-xl font-semibold">Family lines</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Lines are available after you create a workspace on the{" "}
          <Link className="text-[var(--color-accent)] underline" to="/">
            Tree
          </Link>{" "}
          tab.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 p-4 safe-pt safe-pb">
      <h1 className="text-xl font-semibold">Family lines</h1>
      <p className="text-sm text-[var(--color-text-muted)]">
        One workspace can contain several named lines (for example your line and your spouse&apos;s natal line).
        Tag each person with a line. As owner, you can restrict an invited user so they only add or edit people in
        the lines you assign.
      </p>
      {error ? (
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}

      {canEditTree(role) ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-4 space-y-2">
          <h2 className="text-sm font-medium">Add a line</h2>
          <div className="flex flex-wrap gap-2">
            <Input
              className="min-w-0 flex-1"
              placeholder="e.g. Thoranathil"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <Button
              type="button"
              disabled={!newName.trim() || addBranch.isPending}
              onClick={() => {
                setError(null);
                addBranch.mutate(newName.trim());
                setNewName("");
              }}
            >
              Add
            </Button>
          </div>
        </div>
      ) : null}

      <ul className="space-y-2">
        {branches.map((b) => (
          <li
            key={b.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm"
          >
            <span className="font-medium">{b.name}</span>
            {isOwner ? (
              <Button
                type="button"
                variant="ghost"
                className="min-h-10 text-[var(--color-danger)]"
                disabled={delBranch.isPending}
                onClick={() => {
                  if (window.confirm(`Delete line “${b.name}”? People stay; their line tag is cleared.`)) {
                    setError(null);
                    delBranch.mutate(b.id);
                  }
                }}
              >
                Delete
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      {isOwner ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-4 space-y-3">
          <h2 className="text-sm font-medium">Restrict a member to line(s)</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Pick a workspace member and a line. They will only be allowed to create or edit people tagged with that
            line. Add multiple rows for multiple lines. Members with no rows here may work across all lines.
          </p>
          <Select value={pickUser} onChange={(e) => setPickUser(e.target.value)}>
            <option value="">Member…</option>
            {(fmList.data ?? []).map((m: { user_id: string; role: string }) => (
              <option key={m.user_id} value={m.user_id}>
                {shortUser(m.user_id)} ({m.role})
              </option>
            ))}
          </Select>
          <Select value={pickBranch} onChange={(e) => setPickBranch(e.target.value)}>
            <option value="">Line…</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Button
            type="button"
            className="w-full"
            disabled={!pickUser || !pickBranch || addBranchMember.isPending}
            onClick={() => {
              setError(null);
              addBranchMember.mutate({ branchId: pickBranch, userId: pickUser });
              setPickUser("");
              setPickBranch("");
            }}
          >
            Attach member to line
          </Button>
        </div>
      ) : null}

      {isOwner && branchMembers.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-sm font-medium">Assignments</h2>
          <ul className="space-y-1 text-sm">
            {branchMembers.map((row) => {
              const bn = branches.find((b) => b.id === row.branch_id)?.name ?? row.branch_id;
              return (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-2 rounded border border-[var(--color-border)] px-2 py-2"
                >
                  <span>
                    {shortUser(row.user_id)} → {bn}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10"
                    disabled={delBranchMember.isPending}
                    onClick={() => delBranchMember.mutate(row.id)}
                  >
                    Remove
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
