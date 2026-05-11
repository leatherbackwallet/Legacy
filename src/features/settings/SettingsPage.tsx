import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { supabase } from "@/lib/supabaseClient";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { useUiStore } from "@/stores/uiStore";

export function SettingsPage() {
  const nav = useNavigate();
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 p-4 safe-pt safe-pb">
      <h1 className="text-xl font-semibold">Settings</h1>
      {ws.memberships.length > 1 && ws.data ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-4 space-y-2">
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
        </div>
      ) : null}
      <p className="text-sm">
        <Link className="text-[var(--color-accent)] underline" to="/lines">
          Family lines
        </Link>{" "}
        — named branches (e.g. different surnames) inside this workspace.
      </p>
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-4 space-y-3">
        <h2 className="text-sm font-medium">Appearance</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={theme === "dark" ? "primary" : "secondary"} onClick={() => setTheme("dark")}>
            Dark
          </Button>
          <Button type="button" variant={theme === "light" ? "primary" : "secondary"} onClick={() => setTheme("light")}>
            Light
          </Button>
        </div>
      </div>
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
