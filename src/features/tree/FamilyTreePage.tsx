/**
 * Main tree view: focus layout around selected person using @xyflow/react.
 */
import { useCallback, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  type NodeMouseHandler,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { buildFocusLayout } from "@/features/tree/buildLayout";
import { filterFamilyGraphByBranch } from "@/features/tree/graphFilter";
import { PersonFlowNode } from "@/features/tree/PersonFlowNode";
import { PersonSheet } from "@/features/person/PersonSheet";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyBranches, useMyBranchRestriction } from "@/hooks/useFamilyBranches";
import { useFamilyData } from "@/hooks/useFamilyData";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { useUiStore } from "@/stores/uiStore";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

const nodeTypes = { person: PersonFlowNode };

function TreeCanvas({
  persons,
  couples,
  childParents,
  selectedPersonId,
  onSelect,
}: {
  persons: PersonRow[];
  couples: CoupleRow[];
  childParents: ChildParentRow[];
  selectedPersonId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const layout = useMemo(() => {
    const l = buildFocusLayout(selectedPersonId, persons, couples, childParents);
    return {
      nodes: l.nodes.map((n) => ({
        ...n,
        selected: n.id === selectedPersonId,
      })),
      edges: l.edges,
    };
  }, [selectedPersonId, persons, couples, childParents]);
  const [nodes, setNodes, onNodesChange] = useNodesState(layout.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layout.edges);

  useEffect(() => {
    setNodes(layout.nodes);
    setEdges(layout.edges);
  }, [layout.nodes, layout.edges, setNodes, setEdges]);

  const onNodeClick: NodeMouseHandler = useCallback(
    (_, node) => {
      onSelect(node.id);
    },
    [onSelect],
  );

  return (
    <div className="h-[70vh] min-h-[320px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-0)]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        nodesDraggable={false}
        onNodeClick={onNodeClick}
        proOptions={{ hideAttribution: true }}
        minZoom={0.4}
        maxZoom={1.4}
      >
        <Background gap={20} color="var(--color-border)" />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          maskColor="rgba(0,0,0,0.12)"
          nodeStrokeColor="var(--color-border)"
          nodeColor="var(--color-surface-2)"
        />
      </ReactFlow>
    </div>
  );
}

export function FamilyTreePage() {
  const { user } = useAuthSession();
  const ws = useFamilyWorkspace(user?.id);
  const familyId = ws.data?.familyId;
  const role = ws.data?.role ?? "viewer";
  const data = useFamilyData(familyId);
  const selectedPersonId = useUiStore((s) => s.selectedPersonId);
  const setSelectedPersonId = useUiStore((s) => s.setSelectedPersonId);
  const createOpen = useUiStore((s) => s.personCreateOpen);
  const setCreateOpen = useUiStore((s) => s.setPersonCreateOpen);
  const treeBranchFilterId = useUiStore((s) => s.treeBranchFilterId);
  const setTreeBranchFilterId = useUiStore((s) => s.setTreeBranchFilterId);

  const persons = useMemo(() => data.data?.persons ?? [], [data.data]);
  const couples = useMemo(() => data.data?.couples ?? [], [data.data]);
  const childParents = useMemo(() => data.data?.childParents ?? [], [data.data]);

  const branchesQ = useFamilyBranches(familyId);
  const restrictionQ = useMyBranchRestriction(familyId, user?.id);
  const branches = branchesQ.data ?? [];
  const restrictedBranchIds = role === "owner" ? [] : (restrictionQ.data ?? []);

  const { persons: viewPersons, couples: viewCouples, childParents: viewChildParents } = useMemo(
    () => filterFamilyGraphByBranch(persons, couples, childParents, treeBranchFilterId),
    [persons, couples, childParents, treeBranchFilterId],
  );

  const selectedPerson = useMemo(
    () => persons.find((p) => p.id === selectedPersonId) ?? null,
    [persons, selectedPersonId],
  );

  useEffect(() => {
    if (persons.length && !selectedPersonId) {
      setSelectedPersonId(persons[0]!.id);
    }
  }, [persons, selectedPersonId, setSelectedPersonId]);

  useEffect(() => {
    if (!treeBranchFilterId || !selectedPersonId) return;
    const stillVisible = viewPersons.some((p) => p.id === selectedPersonId);
    if (!stillVisible) {
      setSelectedPersonId(viewPersons[0]?.id ?? null);
    }
  }, [treeBranchFilterId, selectedPersonId, viewPersons, setSelectedPersonId]);

  if (ws.isLoading || data.isLoading) {
    return (
      <div className="flex flex-col gap-3 p-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[320px] w-full" />
      </div>
    );
  }

  if (data.error) {
    return (
      <p className="p-4 text-sm text-[var(--color-danger)]" role="alert">
        {(data.error as Error).message}
      </p>
    );
  }

  if (!familyId) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4 p-4 safe-pt safe-pb">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold leading-tight">Family tree</h1>
          <p className="text-sm text-[var(--color-text-muted)]">{ws.data?.familyName}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 0 ? (
            <label className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
              <span className="whitespace-nowrap">Line</span>
              <Select
                className="min-w-[8rem]"
                value={treeBranchFilterId ?? ""}
                onChange={(e) =>
                  setTreeBranchFilterId(e.target.value.length ? e.target.value : null)
                }
              >
                <option value="">All lines</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </label>
          ) : null}
          <Link
            to="/lines"
            className="focus-ring inline-flex min-h-touch min-w-touch items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 text-[0.95rem] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-1)]"
          >
            Lines
          </Link>
          <Link
            to="/search"
            className="focus-ring inline-flex min-h-touch min-w-touch items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 text-[0.95rem] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-1)]"
          >
            Search
          </Link>
          <Button type="button" variant="primary" className="min-h-10" onClick={() => setCreateOpen(true)}>
            Add person
          </Button>
        </div>
      </header>

      {persons.length === 0 ? (
        <EmptyState
          title="Your tree is empty"
          description="Add the first family member to see them here. You can link parents, partners, and children from each profile."
          action={
            <Button type="button" onClick={() => setCreateOpen(true)}>
              Add first person
            </Button>
          }
        />
      ) : viewPersons.length === 0 ? (
        <EmptyState
          title="No one in this line"
          description="Pick another line, clear the filter, or tag people with this line under Family line in their profile."
        />
      ) : (
        <ReactFlowProvider>
          <TreeCanvas
            persons={viewPersons}
            couples={viewCouples}
            childParents={viewChildParents}
            selectedPersonId={selectedPersonId}
            onSelect={setSelectedPersonId}
          />
        </ReactFlowProvider>
      )}

      {user ? (
        <PersonSheet
          open={Boolean(selectedPersonId) && Boolean(selectedPerson) && !createOpen}
          onClose={() => setSelectedPersonId(null)}
          familyId={familyId}
          userId={user.id}
          role={role}
          mode="edit"
          person={selectedPerson}
          persons={persons}
          couples={couples}
          childParents={childParents}
          branches={branches}
          restrictedBranchIds={restrictedBranchIds}
        />
      ) : null}

      {user ? (
        <PersonSheet
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          familyId={familyId}
          userId={user.id}
          role={role}
          mode="create"
          person={null}
          persons={persons}
          couples={couples}
          childParents={childParents}
          branches={branches}
          restrictedBranchIds={restrictedBranchIds}
        />
      ) : null}
    </div>
  );
}
