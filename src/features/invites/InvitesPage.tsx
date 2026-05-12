import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { supabase } from "@/lib/supabaseClient";
import { writeAuditLog } from "@/lib/auditLog";
import { FAMILY_ROLES, type FamilyRole } from "@/constants/domain";

const INVITE_ROLES = FAMILY_ROLES.filter((r) => r !== "owner");
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { canManageInvites } from "@/utils/role";

export function InvitesPage() {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<FamilyRole>("editor");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const familyId = ws.data?.familyId;

  const invitesQuery = useQuery({
    queryKey: ["invitations", familyId],
    enabled: Boolean(familyId) && canManageInvites(ws.data?.role ?? "viewer"),
    queryFn: async () => {
      const { data, error: err } = await supabase
        .from("invitations")
        .select("*")
        .eq("family_id", familyId as string)
        .order("created_at", { ascending: false });
      if (err) throw err;
      return data ?? [];
    },
  });

  const baseUrl = useMemo(() => window.location.origin, []);

  async function createInvite() {
    if (!familyId || !user) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("invitations")
      .insert({
        family_id: familyId,
        email_or_phone: email.trim(),
        role,
        created_by: user.id,
      })
      .select("id, invite_token")
      .single();
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    if (data) {
      await writeAuditLog({
        familyId,
        actionType: "invite",
        targetType: "family",
        targetId: familyId,
        afterJson: { invitation_id: data.id },
      });
    }
    setEmail("");
    await qc.invalidateQueries({ queryKey: ["invitations", familyId] });
  }

  if (ws.isLoading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>;
  }

  if (!ws.data) {
    return (
      <div className="p-4 safe-pt safe-pb">
        <h1 className="text-xl font-semibold">Invitations</h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Create a workspace on the{" "}
          <Link className="text-[var(--color-accent)] underline" to="/">
            Tree
          </Link>{" "}
          tab first, then you can invite people here.
        </p>
      </div>
    );
  }

  if (!canManageInvites(ws.data.role)) {
    return (
      <div className="p-4">
        <p className="text-sm text-[var(--color-text-muted)]">Only the family owner can manage invitations.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 p-4 safe-pt safe-pb">
      <h1 className="text-xl font-semibold">Invitations</h1>
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-4 space-y-3">
        <h2 className="text-sm font-medium text-[var(--color-text)]">Create invite</h2>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-[var(--color-text-muted)]">Email or phone (label only)</span>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-[var(--color-text-muted)]">Role</span>
          <Select value={role} onChange={(e) => setRole(e.target.value as FamilyRole)}>
            {INVITE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r === "family_admin" ? "family_admin (tree link admin)" : r}
              </option>
            ))}
          </Select>
        </label>
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="button" disabled={busy || !email.trim()} className="w-full" onClick={() => void createInvite()}>
          {busy ? "Saving…" : "Create invitation"}
        </Button>
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-medium">Pending invites</h2>
        {invitesQuery.isLoading ? <p className="text-sm text-[var(--color-text-muted)]">Loading invites…</p> : null}
        {invitesQuery.error ? (
          <p className="text-sm text-[var(--color-danger)]">{(invitesQuery.error as Error).message}</p>
        ) : null}
        <ul className="space-y-2">
          {(invitesQuery.data ?? [])
            .filter((i) => i.status === "pending")
            .map((i) => {
              const link = `${baseUrl}/invite/${i.invite_token}`;
              return (
                <li
                  key={i.id}
                  className="flex flex-col gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-sm"
                >
                  <div className="flex justify-between gap-2">
                    <span>{i.email_or_phone}</span>
                    <span className="text-[var(--color-text-muted)]">{i.role}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      className="min-h-10"
                      onClick={async () => {
                        await navigator.clipboard.writeText(link);
                        setCopied(i.id);
                        setTimeout(() => setCopied(null), 2000);
                      }}
                    >
                      {copied === i.id ? "Copied" : "Copy link"}
                    </Button>
                  </div>
                </li>
              );
            })}
        </ul>
      </div>
    </div>
  );
}
