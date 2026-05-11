import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabaseClient";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useUiStore } from "@/stores/uiStore";

export function InviteAcceptPage() {
  const { token } = useParams();
  const { user, loading } = useAuthSession();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function accept() {
    if (!user || !token) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc("accept_invitation", { p_token: token });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    if (!data) {
      setError("Invite could not be accepted.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["family_memberships", user.id] });
    await qc.refetchQueries({ queryKey: ["family_memberships", user.id] });
    useUiStore.getState().setActiveFamilyId(data);
    nav("/", { replace: true });
  }

  if (loading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md space-y-3 p-4">
        <h1 className="text-xl font-semibold">Accept invitation</h1>
        <p className="text-sm text-[var(--color-text-muted)]">Sign in first, then return to this link.</p>
        <Button type="button" onClick={() => nav(`/login?next=/invite/${token ?? ""}`)}>
          Go to sign in
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-3 p-4 safe-pt safe-pb">
      <h1 className="text-xl font-semibold">Join family</h1>
      <p className="text-sm text-[var(--color-text-muted)]">
        You will be added to the family workspace associated with this invite.
      </p>
      {error ? (
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="button" disabled={busy || !token} className="w-full" onClick={() => void accept()}>
        {busy ? "Joining…" : "Accept invite"}
      </Button>
    </div>
  );
}
