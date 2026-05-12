import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyData } from "@/hooks/useFamilyData";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { displayNameForPerson } from "@/lib/displayName";
import { personMatchesSearch } from "@/lib/personSearch";
import { useUiStore } from "@/stores/uiStore";

export function SearchPage() {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const data = useFamilyData(ws.data?.familyId);
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const setSelected = useUiStore((s) => s.setSelectedPersonId);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    const persons = data.data?.persons ?? [];
    return persons.filter((p) => personMatchesSearch(p, needle));
  }, [data.data?.persons, q]);

  if (ws.isLoading || data.isLoading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>;
  }

  if (!ws.data?.familyId) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-3 px-3 safe-pt safe-pb sm:px-4">
        <h1 className="text-xl font-semibold">Search</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Create a workspace on the{" "}
          <Link className="text-[var(--color-accent)] underline" to="/">
            Tree
          </Link>{" "}
          tab first, then you can search people here.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 px-3 safe-pt safe-pb sm:px-4">
      <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text)]">Search</h1>
      <Card padding={false} className="space-y-3 p-4">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-[var(--color-text-muted)]">Find a person</span>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone, email…" />
        </label>
        <ul className="space-y-2">
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="focus-ring w-full rounded-xl border border-[var(--color-border)]/80 bg-[var(--color-surface-0)] px-3 py-2.5 text-left text-sm transition-colors hover:bg-[var(--color-surface-2)]"
                onClick={() => {
                  setSelected(p.id);
                  nav("/");
                }}
              >
                <span className="font-medium text-[var(--color-text)]">{displayNameForPerson(p)}</span>
              </button>
            </li>
          ))}
        </ul>
        {q.trim() && results.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No matches. Try another spelling.</p>
        ) : null}
      </Card>
    </div>
  );
}
