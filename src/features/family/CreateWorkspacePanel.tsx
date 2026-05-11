/**
 * Creates the first family workspace via create_family_with_owner RPC.
 * Used on the tree page (before a workspace exists) and on the optional /family/setup route.
 */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { supabase } from "@/lib/supabaseClient";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useUiStore } from "@/stores/uiStore";

type CreateWorkspacePanelProps = {
  variant?: "embedded" | "page";
  onCreated?: () => void;
};

export function CreateWorkspacePanel({ variant = "embedded", onCreated }: CreateWorkspacePanelProps) {
  const { user } = useAuthSession();
  const qc = useQueryClient();
  const [name, setName] = useState("My family");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onCreate() {
    if (!user) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc("create_family_with_owner", {
      p_name: name,
    });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    if (!data) {
      setError("Could not create family.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["family_memberships", user.id] });
    await qc.refetchQueries({ queryKey: ["family_memberships", user.id] });
    useUiStore.getState().setActiveFamilyId(data);
    onCreated?.();
  }

  const isPage = variant === "page";

  return (
    <div className={`flex flex-col gap-4 ${isPage ? "mx-auto min-h-full max-w-md" : "rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-4"}`}>
      <div>
        <h2 className={`font-semibold ${isPage ? "text-2xl" : "text-lg"}`}>
          {isPage ? "Create your family workspace" : "Start your workspace"}
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          {isPage
            ? "This creates your private tree and makes you the owner. You can invite relatives later."
            : "Name your tree, then add people. You stay the owner and can invite others later."}
        </p>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-[var(--color-text-muted)]">Workspace name</span>
        <Input value={name} onChange={(ev) => setName(ev.target.value)} />
      </label>
      {error ? (
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="button" className={isPage ? "w-full" : ""} disabled={busy} onClick={() => void onCreate()}>
        {busy ? "Creating…" : "Create workspace"}
      </Button>
    </div>
  );
}
