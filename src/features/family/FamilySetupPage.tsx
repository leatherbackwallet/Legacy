import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { supabase } from "@/lib/supabaseClient";
import { useAuthSession } from "@/hooks/useAuthSession";

export function FamilySetupPage() {
  const { user } = useAuthSession();
  const qc = useQueryClient();
  const nav = useNavigate();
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
    await qc.invalidateQueries({ queryKey: ["family_workspace", user.id] });
    nav("/", { replace: true });
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col gap-4 p-4 safe-pt safe-pb">
      <h1 className="text-2xl font-semibold">Create your family workspace</h1>
      <p className="text-sm text-[var(--color-text-muted)]">
        This creates your private tree and makes you the owner. You can invite relatives later.
      </p>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-[var(--color-text-muted)]">Family name</span>
        <Input value={name} onChange={(ev) => setName(ev.target.value)} />
      </label>
      {error ? (
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="button" className="w-full" disabled={busy} onClick={() => void onCreate()}>
        {busy ? "Creating…" : "Create family"}
      </Button>
    </div>
  );
}
