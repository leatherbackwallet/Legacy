import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabaseClient";
import { useUiStore } from "@/stores/uiStore";

export function SettingsPage() {
  const nav = useNavigate();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 p-4 safe-pt safe-pb">
      <h1 className="text-xl font-semibold">Settings</h1>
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
