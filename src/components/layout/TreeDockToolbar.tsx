/**
 * Tree-only controls in the bottom nav on `/` so the tree page header stays minimal.
 * Workspace, line filter, layout mode, and Add sit next to global tabs (Lines, Search, …).
 */
import { useMatch } from "react-router-dom";
import { Select } from "@/components/ui/Select";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyBranches } from "@/hooks/useFamilyBranches";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { useUiStore } from "@/stores/uiStore";

/** Fixed widths override `Select`’s `w-full` so flex siblings do not collapse into each other. */
const dockSelectClass =
  "!h-12 !min-h-12 !w-[7.25rem] shrink-0 rounded-xl !border-[var(--color-border)] !bg-[var(--color-surface-2)] !px-2 !py-0 !text-[11px] leading-tight text-[var(--color-text)] sm:!w-[8rem]";

export function TreeDockToolbar() {
  const treeMatch = useMatch({ path: "/", end: true });
  const isTree = Boolean(treeMatch);
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const familyId = ws.data?.familyId;
  const branchesQ = useFamilyBranches(familyId);
  const branches = branchesQ.data ?? [];

  const treeBranchFilterId = useUiStore((s) => s.treeBranchFilterId);
  const setTreeBranchFilterId = useUiStore((s) => s.setTreeBranchFilterId);
  const treeLayoutMode = useUiStore((s) => s.treeLayoutMode);
  const setTreeLayoutMode = useUiStore((s) => s.setTreeLayoutMode);
  const setPersonCreateOpen = useUiStore((s) => s.setPersonCreateOpen);

  if (!isTree || !user || ws.isLoading || !familyId) {
    return null;
  }

  const showWorkspace = ws.memberships.length > 1;
  const showLine = branches.length > 0;

  return (
    <div className="flex shrink-0 grow-0 flex-nowrap items-center gap-1.5 border-l border-[var(--color-border)] pl-2 sm:pl-2.5">
      <button
        type="button"
        className="focus-ring flex h-12 min-h-12 shrink-0 items-center justify-center gap-0.5 rounded-xl px-2.5 text-[11px] font-semibold leading-tight text-white transition-opacity hover:opacity-95 active:opacity-90"
        style={{ background: "var(--color-accent)" }}
        title="Add a person"
        aria-label="Add person"
        onClick={() => setPersonCreateOpen(true)}
      >
        <span className="text-base leading-none" aria-hidden>
          +
        </span>
        <span>Add</span>
      </button>
      {showWorkspace ? (
        <Select
          aria-label="Workspace"
          title="Workspace"
          className={dockSelectClass}
          value={familyId}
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
      ) : null}
      {showLine ? (
        <Select
          aria-label="Family line filter"
          title="Line"
          className={dockSelectClass}
          value={treeBranchFilterId ?? ""}
          onChange={(e) => setTreeBranchFilterId(e.target.value.length ? e.target.value : null)}
        >
          <option value="">All lines</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      ) : null}
      <Select
        aria-label="Tree layout"
        title="View: around selected person or full workspace map"
        className={dockSelectClass}
        value={treeLayoutMode}
        onChange={(e) => setTreeLayoutMode(e.target.value as "focus" | "workspace")}
      >
        <option value="focus">Selected</option>
        <option value="workspace">Full map</option>
      </Select>
    </div>
  );
}
