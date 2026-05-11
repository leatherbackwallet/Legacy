/**
 * Mobile shell: primary navigation and outlet for feature routes.
 */
import { NavLink, Outlet } from "react-router-dom";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { canManageInvites } from "@/utils/role";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `focus-ring flex min-h-touch min-w-touch flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-xs font-medium ${
    isActive ? "text-[var(--color-accent)]" : "text-[var(--color-text-muted)]"
  }`;

export function AppShell() {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const showInvites = ws.data && canManageInvites(ws.data.role);

  return (
    <div className="flex min-h-full flex-col">
      <main className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom,0px))]">
        <Outlet />
      </main>
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[var(--color-border)] bg-[var(--color-surface-1)] px-2 safe-pb"
        aria-label="Main"
      >
        <NavLink to="/" end className={linkClass}>
          Tree
        </NavLink>
        <NavLink to="/lines" className={linkClass}>
          Lines
        </NavLink>
        <NavLink to="/search" className={linkClass}>
          Search
        </NavLink>
        <NavLink to="/activity" className={linkClass}>
          Activity
        </NavLink>
        {showInvites ? (
          <NavLink to="/invites" className={linkClass}>
            Invites
          </NavLink>
        ) : null}
        <NavLink to="/settings" className={linkClass}>
          Settings
        </NavLink>
      </nav>
    </div>
  );
}
