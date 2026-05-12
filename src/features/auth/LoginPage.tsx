import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { supabase } from "@/lib/supabaseClient";
import { useAuthSession } from "@/hooks/useAuthSession";

export function LoginPage() {
  const { user, loading } = useAuthSession();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    nav("/", { replace: true });
  }

  if (loading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>;
  }
  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col gap-4 px-3 safe-pt safe-pb sm:px-4">
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-text)]">Sign in</h1>
      <Card className="space-y-3">
      <form className="flex flex-col gap-3" onSubmit={onSubmit} noValidate>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-[var(--color-text-muted)]">Email</span>
          <Input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(ev) => setEmail(ev.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-[var(--color-text-muted)]">Password</span>
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(ev) => setPassword(ev.target.value)}
            required
          />
        </label>
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      </Card>
      <p className="text-sm text-[var(--color-text-muted)]">
        New here?{" "}
        <Link className="text-[var(--color-accent)] underline" to="/signup">
          Create an account
        </Link>
      </p>
    </div>
  );
}
