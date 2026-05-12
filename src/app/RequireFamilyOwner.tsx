/**
 * Gates routes to the signed-in workspace owner (superadmin) for the active family.
 */
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";

export function RequireFamilyOwner({ children }: { children: ReactNode }) {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);

  if (ws.isLoading) {
    return <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>;
  }

  if (!user || !ws.data?.familyId || ws.data.role !== "owner") {
    return <Navigate to="/" replace />;
  }

  return children;
}
