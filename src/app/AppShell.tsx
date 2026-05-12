/**
 * Mobile shell: primary navigation and outlet for feature routes.
 */
import { NavLink, Outlet } from "react-router-dom";
import { TreeDockToolbar } from "@/components/layout/TreeDockToolbar";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { usePendingPersonEditRequestCount } from "@/hooks/usePersonEditAccess";
import { canManageInvites } from "@/utils/role";

/** Each tab keeps its natural width and scrolls horizontally — avoid `flex-1` here or labels overlap when the tree toolbar is present. */
const linkClass = ({ isActive }: { isActive: boolean }) =>
  `focus-ring touch-manipulation flex h-12 min-h-12 shrink-0 grow-0 basis-auto flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 text-[11px] font-medium tracking-tight transition-colors ${
    isActive
      ? "bg-[var(--color-surface-2)] text-[var(--color-accent)] shadow-sm"
      : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]/50 hover:text-[var(--color-text)]"
  }`;

export function AppShell() {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const showInvites = ws.data && canManageInvites(ws.data.role);
  const isOwner = ws.data?.role === "owner";
  const pendingAccessCount = usePendingPersonEditRequestCount(ws.data?.familyId, Boolean(isOwner));
  const pendingBadge = pendingAccessCount.data ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <main className="safe-pt flex min-h-0 flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))]">
        <Outlet />
      </main>
      <nav
        className="pointer-events-none fixed bottom-0 left-0 right-0 z-40 flex justify-center px-3 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-2"
        aria-label="Main"
      >
        <div className="pointer-events-auto flex max-h-14 w-full max-w-2xl min-w-0 flex-nowrap items-stretch gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/92 p-1.5 shadow-[var(--shadow-float)] backdrop-blur-md [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <NavLink to="/" end className={linkClass}>
          Tree
        </NavLink>
        <TreeDockToolbar />
        <NavLink to="/lines" className={linkClass}>
          Lines
        </NavLink>
        <NavLink to="/search" className={linkClass}>
          Search
        </NavLink>
        <NavLink to="/activity" className={({ isActive }) => `${linkClass({ isActive })} relative`}>
          Activity
          {pendingBadge > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-[0.65rem] font-semibold leading-none text-white">
              {pendingBadge > 9 ? "9+" : pendingBadge}
            </span>
          ) : null}
        </NavLink>
        {showInvites ? (
          <NavLink to="/invites" className={linkClass}>
            Invites
          </NavLink>
        ) : null}
        {isOwner ? (
          <NavLink to="/admin" className={linkClass}>
            Admin
          </NavLink>
        ) : null}
        <NavLink to="/settings" className={linkClass}>
          Settings
        </NavLink>
        </div>
      </nav>
    </div>
  );
}
