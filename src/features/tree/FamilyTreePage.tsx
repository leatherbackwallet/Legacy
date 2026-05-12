/**
 * Main tree view: focus layout around selected person using @xyflow/react.
 * Person summary, create, and edit live in the right dock beside the canvas (all breakpoints)
 * so the graph is not replaced by a stacked or full-screen sheet on narrow viewports.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type EdgeMouseHandler,
  type Node,
  type NodeMouseHandler,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  buildFocusLayout,
  buildWorkspaceOverviewLayout,
  mergeMainLayoutWithFloating,
  type PersonNodeData,
} from "@/features/tree/buildLayout";
import { getUnattachedPersonIds } from "@/lib/personAttachment";
import { filterFamilyGraphByBranch } from "@/features/tree/graphFilter";
import { PersonFlowNode } from "@/features/tree/PersonFlowNode";
import { CreateWorkspacePanel } from "@/features/family/CreateWorkspacePanel";
import { PersonRelationPreviewSheet } from "@/features/person/PersonRelationPreviewSheet";
import { PersonSheet } from "@/features/person/PersonSheet";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useFamilyBranches, useMyBranchRestriction } from "@/hooks/useFamilyBranches";
import { useFamilyData } from "@/hooks/useFamilyData";
import { useFamilyWorkspace } from "@/hooks/useFamilyWorkspace";
import { useUiStore } from "@/stores/uiStore";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";
import { displayNameForPerson } from "@/lib/displayName";
import { matchingPersonIdsForNeedle } from "@/lib/personSearch";

const nodeTypes = { person: PersonFlowNode };

/** Re-fit viewport when nodes/edges change so unlinked (floating) cards are not left off-screen. */
function TreeFitViewSync({ nodeCount, edgeCount }: { nodeCount: number; edgeCount: number }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      void fitView({ padding: 0.2, duration: 180 });
    });
    return () => window.cancelAnimationFrame(id);
  }, [nodeCount, edgeCount, fitView]);
  return null;
}

/** Refetch family graph from the server and re-center the viewport on the tree. */
function TreeRefreshControl({
  onRefresh,
  pending,
}: {
  onRefresh: () => Promise<unknown>;
  pending: boolean;
}) {
  const { fitView } = useReactFlow();
  const handleClick = useCallback(() => {
    void (async () => {
      await onRefresh();
      window.requestAnimationFrame(() => {
        void fitView({ padding: 0.2, duration: 220 });
      });
    })();
  }, [onRefresh, fitView]);

  return (
    <Panel position="top-left" className="z-30 m-2">
      <button
        type="button"
        className="focus-ring flex h-11 w-11 touch-manipulation items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-text-muted)] shadow-[var(--shadow-card)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)] disabled:pointer-events-none disabled:opacity-50 sm:h-9 sm:w-9"
        aria-label="Refresh tree"
        title="Refresh tree from server"
        disabled={pending}
        onClick={handleClick}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={pending ? "animate-spin" : ""}
        >
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </svg>
      </button>
    </Panel>
  );
}

function TreeCanvas({
  persons,
  couples,
  childParents,
  floatingPersonIds,
  selectedPersonId,
  onSelectPerson,
  onEditPerson,
  layoutMode,
  onTreeRefresh,
  treeRefreshPending,
}: {
  persons: PersonRow[];
  couples: CoupleRow[];
  childParents: ChildParentRow[];
  floatingPersonIds: string[];
  selectedPersonId: string | null;
  onSelectPerson: (id: string) => void;
  onEditPerson: (id: string) => void;
  layoutMode: "focus" | "workspace";
  onTreeRefresh: () => Promise<unknown>;
  treeRefreshPending: boolean;
}) {
  const layout = useMemo(() => {
    if (layoutMode === "workspace") {
      const l = buildWorkspaceOverviewLayout(persons, couples, childParents);
      return {
        nodes: l.nodes.map((n) => ({
          ...n,
          selected: n.id === selectedPersonId,
        })),
        edges: l.edges,
      };
    }
    const l = buildFocusLayout(selectedPersonId, persons, couples, childParents);
    const personsById = new Map(persons.map((p) => [p.id, p]));
    const merged = mergeMainLayoutWithFloating(l, floatingPersonIds, personsById);
    return {
      nodes: merged.nodes.map((n) => ({
        ...n,
        selected: n.id === selectedPersonId,
      })),
      edges: merged.edges,
    };
  }, [layoutMode, selectedPersonId, persons, couples, childParents, floatingPersonIds]);

  /** When this changes, the layout algorithm produced a new graph placement; otherwise keep dragged positions. */
  const layoutStructureKey = useMemo(
    () =>
      JSON.stringify({
        layoutMode,
        selectedPersonId,
        personIds: persons.map((p) => p.id).sort(),
        coupleIds: couples.map((c) => c.id).sort(),
        childParentIds: childParents.map((r) => r.id).sort(),
        floatingIds: [...floatingPersonIds].sort(),
      }),
    [layoutMode, selectedPersonId, persons, couples, childParents, floatingPersonIds],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<PersonNodeData>>(
    layout.nodes as Node<PersonNodeData>[],
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState(layout.edges);
  const prevLayoutStructureKeyRef = useRef<string | null>(null);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const [treeSearchQ, setTreeSearchQ] = useState("");
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [pinnedEdgeId, setPinnedEdgeId] = useState<string | null>(null);
  const edgeHoverClearRef = useRef<number | null>(null);
  const nodeClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const theme = useUiStore((s) => s.theme);
  const flowColorMode = theme === "light" ? "light" : "dark";

  const searchNeedle = treeSearchQ.trim().toLowerCase();
  const matchingIds = useMemo(
    () => matchingPersonIdsForNeedle(persons, searchNeedle),
    [persons, searchNeedle],
  );

  const clearEdgeHoverTimer = useCallback(() => {
    if (edgeHoverClearRef.current) {
      clearTimeout(edgeHoverClearRef.current);
      edgeHoverClearRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearEdgeHoverTimer();
  }, [clearEdgeHoverTimer]);

  useEffect(() => {
    setPinnedEdgeId(null);
    setHoveredEdgeId(null);
    clearEdgeHoverTimer();
  }, [layoutMode, selectedPersonId, clearEdgeHoverTimer]);

  const effectiveEdgeId = pinnedEdgeId ?? hoveredEdgeId;

  const visualNodes = useMemo((): Node<PersonNodeData>[] => {
    const searchOn = matchingIds !== null;
    const activeEdge = effectiveEdgeId
      ? layout.edges.find((e) => e.id === effectiveEdgeId)
      : undefined;
    return layout.nodes.map((node) => {
      const isEndpoint =
        activeEdge !== undefined &&
        (node.id === activeEdge.source || node.id === activeEdge.target);
      return {
        ...node,
        zIndex: 8,
        selected: Boolean(node.selected),
        data: {
          ...node.data,
          searchActive: searchOn,
          searchDimmed: searchOn ? !matchingIds!.has(node.id) : false,
          edgeEndpointHighlight: isEndpoint,
          edgeDimmed: Boolean(activeEdge && !isEndpoint),
        },
      };
    });
  }, [layout.nodes, layout.edges, matchingIds, effectiveEdgeId]);

  const visualEdges = useMemo((): Edge[] => {
    const activeId = pinnedEdgeId ?? hoveredEdgeId;
    return layout.edges.map((e) => {
      const isActive = activeId === e.id;
      const edgeData = e.data as { treeEdgeKind?: string } | undefined;
      const isSpouseEdge = edgeData?.treeEdgeKind === "spouse";
      let zIndex = 0;
      if (isSpouseEdge) zIndex = isActive ? 58 : 52;
      else if (isActive) zIndex = 15;

      const baseStyle = { ...(e.style ?? {}) } as Record<string, string | number | undefined>;
      if (matchingIds) {
        baseStyle.opacity = isActive ? 1 : 0.12;
      } else if (isActive) {
        baseStyle.opacity = 1;
      }
      if (isActive) {
        const w = Number(baseStyle.strokeWidth ?? 2);
        baseStyle.strokeWidth = Math.max(w, 3);
      }
      return {
        ...e,
        zIndex,
        type: "smoothstep",
        pathOptions: { borderRadius: 14, ...(e as { pathOptions?: { borderRadius?: number } }).pathOptions },
        className: ["legacy-tree-edge", isActive ? "legacy-tree-edge--active" : "", isSpouseEdge ? "legacy-tree-edge--spouse" : ""]
          .filter(Boolean)
          .join(" "),
        style: baseStyle,
      };
    });
  }, [layout.edges, matchingIds, pinnedEdgeId, hoveredEdgeId]);

  useLayoutEffect(() => {
    const prevKey = prevLayoutStructureKeyRef.current;
    const structureChanged =
      prevKey === null ? true : prevKey !== layoutStructureKey;
    prevLayoutStructureKeyRef.current = layoutStructureKey;

    setNodes((prev) => {
      const next = visualNodes as Node<PersonNodeData>[];
      if (structureChanged || prev.length === 0) {
        return next;
      }
      const posById = new Map(prev.map((n) => [n.id, { ...n.position }]));
      return next.map((n) => {
        const p = posById.get(n.id);
        if (!p) return n;
        return { ...n, position: p };
      });
    });
    setEdges(visualEdges);
  }, [layoutStructureKey, visualNodes, visualEdges, setNodes, setEdges]);

  useEffect(() => {
    return () => {
      if (nodeClickTimerRef.current) clearTimeout(nodeClickTimerRef.current);
    };
  }, []);

  const nodeClickDelayMs = 280;

  const onEdgeMouseEnter: EdgeMouseHandler = useCallback(
    (_, edge) => {
      clearEdgeHoverTimer();
      setHoveredEdgeId(edge.id);
    },
    [clearEdgeHoverTimer],
  );

  const onEdgeMouseLeave: EdgeMouseHandler = useCallback(() => {
    edgeHoverClearRef.current = window.setTimeout(() => {
      edgeHoverClearRef.current = null;
      setHoveredEdgeId(null);
    }, 100);
  }, []);

  const onEdgeClick: EdgeMouseHandler = useCallback((event, edge) => {
    event.stopPropagation();
    setPinnedEdgeId((cur) => (cur === edge.id ? null : edge.id));
  }, []);

  const onPaneClick = useCallback(() => {
    setPinnedEdgeId(null);
    setHoveredEdgeId(null);
    clearEdgeHoverTimer();
  }, [clearEdgeHoverTimer]);

  const onNodeClick: NodeMouseHandler = useCallback(
    (_, node) => {
      setPinnedEdgeId(null);
      clearEdgeHoverTimer();
      setHoveredEdgeId(null);
      if (nodeClickTimerRef.current) clearTimeout(nodeClickTimerRef.current);
      nodeClickTimerRef.current = setTimeout(() => {
        nodeClickTimerRef.current = null;
        onSelectPerson(node.id);
      }, nodeClickDelayMs);
    },
    [onSelectPerson, clearEdgeHoverTimer],
  );

  const onNodeDoubleClick: NodeMouseHandler = useCallback(
    (_, node) => {
      if (nodeClickTimerRef.current) {
        clearTimeout(nodeClickTimerRef.current);
        nodeClickTimerRef.current = null;
      }
      onEditPerson(node.id);
    },
    [onEditPerson],
  );

  return (
    <div className="flex min-h-[min(52dvh,280px)] min-w-0 flex-1 flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-0)] shadow-[var(--shadow-card)] sm:min-h-[240px]">
      <ReactFlow
        className="min-h-0 flex-1"
        colorMode={flowColorMode}
        zIndexMode="manual"
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        nodesDraggable
        selectNodesOnDrag={false}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onEdgeMouseEnter={onEdgeMouseEnter}
        onEdgeMouseLeave={onEdgeMouseLeave}
        onEdgeClick={onEdgeClick}
        onPaneClick={onPaneClick}
        defaultEdgeOptions={{
          type: "smoothstep",
          interactionWidth: 22,
        }}
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: true }}
        minZoom={0.4}
        maxZoom={1.4}
      >
        <TreeFitViewSync nodeCount={nodes.length} edgeCount={edges.length} />
        <TreeRefreshControl onRefresh={onTreeRefresh} pending={treeRefreshPending} />
        <Panel position="top-right" className="z-30 m-2 w-[min(calc(100vw-3rem),18rem)] max-sm:max-w-[calc(100vw-5.5rem)]">
          <label className="relative block rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] shadow-[var(--shadow-card)]">
            <span className="pointer-events-none absolute left-2.5 top-1/2 flex h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M16 16 21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <Input
              value={treeSearchQ}
              onChange={(e) => setTreeSearchQ(e.target.value)}
              placeholder="Find person…"
              aria-label="Find person on tree"
              autoComplete="off"
              className="!min-h-10 !rounded-xl !border-0 !bg-transparent py-2 pl-9 pr-2 !text-base !shadow-none focus-visible:ring-0 sm:!min-h-9 sm:!text-sm"
            />
          </label>
        </Panel>
        <Background gap={20} color="var(--color-border)" />
        <Controls showInteractive={false} />
        {minimapOpen ? (
          <>
            <MiniMap
              pannable
              zoomable
              maskColor="rgba(0,0,0,0.12)"
              nodeStrokeColor="var(--color-border)"
              nodeColor="var(--color-surface-2)"
              className="rounded-xl border border-[var(--color-border)] shadow-[var(--shadow-card)]"
            />
            <Panel
              position="bottom-right"
              className="z-20 m-2 mb-[158px] flex justify-end"
            >
              <button
                type="button"
                className="focus-ring flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-1)] text-sm leading-none text-[var(--color-text-muted)] shadow-sm hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
                aria-label="Hide overview map"
                title="Hide map"
                onClick={() => setMinimapOpen(false)}
              >
                <span aria-hidden>×</span>
              </button>
            </Panel>
          </>
        ) : (
          <Panel position="bottom-right" className="z-20 m-2">
            <button
              type="button"
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-text-muted)] shadow-sm hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
              aria-label="Show overview map"
              title="Overview map"
              onClick={() => setMinimapOpen(true)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M9 20 3 17.382V5.618L9 3l6 3 6-3v11.764L15 21l-6-3v-7" />
                <path d="M9 10V3" />
                <path d="M15 7v14" />
              </svg>
            </button>
          </Panel>
        )}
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
  const personEditSheetOpen = useUiStore((s) => s.personEditSheetOpen);
  const setPersonEditSheetOpen = useUiStore((s) => s.setPersonEditSheetOpen);
  const createOpen = useUiStore((s) => s.personCreateOpen);
  const setCreateOpen = useUiStore((s) => s.setPersonCreateOpen);
  const treeBranchFilterId = useUiStore((s) => s.treeBranchFilterId);
  const treeLayoutMode = useUiStore((s) => s.treeLayoutMode);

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

  const floatingPersonIds = useMemo(() => {
    const unattached = getUnattachedPersonIds(persons, couples, childParents);
    return unattached.filter((id) => viewPersons.some((p) => p.id === id));
  }, [persons, couples, childParents, viewPersons]);

  const selectedPerson = useMemo(
    () => persons.find((p) => p.id === selectedPersonId) ?? null,
    [persons, selectedPersonId],
  );

  useEffect(() => {
    if (!treeBranchFilterId || !selectedPersonId) return;
    const stillVisible = viewPersons.some((p) => p.id === selectedPersonId);
    if (!stillVisible) {
      setPersonEditSheetOpen(false);
      setSelectedPersonId(viewPersons[0]?.id ?? null);
    }
  }, [
    treeBranchFilterId,
    selectedPersonId,
    viewPersons,
    setSelectedPersonId,
    setPersonEditSheetOpen,
  ]);

  const handleSelectPersonFromTree = useCallback(
    (id: string) => {
      setSelectedPersonId(id);
      setPersonEditSheetOpen(false);
    },
    [setSelectedPersonId, setPersonEditSheetOpen],
  );

  const handleEditPersonFromTree = useCallback(
    (id: string) => {
      setSelectedPersonId(id);
      setPersonEditSheetOpen(true);
    },
    [setSelectedPersonId, setPersonEditSheetOpen],
  );

  const refetchFamilyTree = useCallback(() => data.refetch(), [data]);

  if (ws.isLoading || data.isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 safe-pt safe-pb sm:px-4">
        <Skeleton className="h-8 w-44 shrink-0 rounded-xl" />
        <Skeleton className="min-h-0 flex-1 rounded-2xl" />
      </div>
    );
  }

  if (data.error) {
    return (
      <p className="px-3 py-4 text-sm text-[var(--color-danger)] sm:px-4" role="alert">
        {(data.error as Error).message}
      </p>
    );
  }

  if (!familyId) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-4 px-3 safe-pt safe-pb sm:px-4">
        <header>
          <h1 className="text-xl font-semibold leading-tight">Family tree</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Create a workspace first, then add people and relationships from here.
          </p>
        </header>
        <CreateWorkspacePanel variant="embedded" />
      </div>
    );
  }

  const treeRightDockOpen = Boolean(
    user && (createOpen || (Boolean(selectedPersonId) && Boolean(selectedPerson))),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 safe-pt safe-pb sm:px-4">
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden md:flex-row md:items-stretch">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden md:min-h-0">
      <header className="flex min-w-0 shrink-0 items-baseline gap-2 px-0.5 py-1 sm:px-1">
        <h1 className="shrink-0 text-sm font-semibold leading-tight tracking-tight text-[var(--color-text)] sm:text-base">
          Family tree
        </h1>
        {ws.data?.familyName ? (
          <span
            className="min-w-0 truncate text-xs text-[var(--color-text-muted)]"
            title={ws.data.familyName}
          >
            · {ws.data.familyName}
          </span>
        ) : null}
      </header>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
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
      ) : viewPersons.length === 0 && floatingPersonIds.length === 0 ? (
        <EmptyState
          title="No one in this line"
          description="Pick another line, clear the filter, or tag people with this line under Family line in their profile."
        />
      ) : (
        <ReactFlowProvider>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <TreeCanvas
              persons={viewPersons}
              couples={viewCouples}
              childParents={viewChildParents}
              floatingPersonIds={treeLayoutMode === "workspace" ? [] : floatingPersonIds}
              selectedPersonId={selectedPersonId}
              onSelectPerson={handleSelectPersonFromTree}
              onEditPerson={handleEditPersonFromTree}
              layoutMode={treeLayoutMode}
              onTreeRefresh={refetchFamilyTree}
              treeRefreshPending={data.isFetching}
            />
          </div>
        </ReactFlowProvider>
      )}
      </div>

      {treeLayoutMode === "focus" && floatingPersonIds.length > 0 ? (
        <div className="space-y-2 text-xs text-[var(--color-text-muted)]">
          <p>
            Dashed cards are people not linked yet (no partner or parent–child row). They sit beside the main tree—
            the view zooms to include them when the graph updates.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="shrink-0 font-medium text-[var(--color-text)]">Not linked:</span>
            {floatingPersonIds.map((id) => {
              const p = viewPersons.find((x) => x.id === id);
              if (!p) return null;
              return (
                <Button
                  key={id}
                  type="button"
                  variant="secondary"
                  className="!min-h-10 py-1.5 text-xs sm:!min-h-8 sm:py-1"
                  onClick={() => handleSelectPersonFromTree(id)}
                >
                  {displayNameForPerson(p)}
                </Button>
              );
            })}
          </div>
        </div>
      ) : null}
      </div>

      {treeRightDockOpen && user ? (
        <aside className="flex min-h-0 w-full max-h-[min(52dvh,30rem)] shrink-0 flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] shadow-[var(--shadow-card)] md:max-h-none md:max-w-[min(26rem,calc(100vw-7rem))] md:w-[max(15rem,min(26rem,42vw))]">
          {createOpen ? (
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
          ) : personEditSheetOpen && selectedPerson ? (
            <PersonSheet
              open={Boolean(selectedPersonId) && personEditSheetOpen && !createOpen}
              onClose={() => setPersonEditSheetOpen(false)}
              onPersonDeleted={() => setSelectedPersonId(null)}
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
          ) : selectedPerson ? (
            <PersonRelationPreviewSheet
              open={Boolean(selectedPersonId) && !personEditSheetOpen && !createOpen}
              person={selectedPerson}
              persons={persons}
              couples={couples}
              childParents={childParents}
              onClose={() => setSelectedPersonId(null)}
              onEditProfile={() => setPersonEditSheetOpen(true)}
            />
          ) : null}
        </aside>
      ) : null}
      </div>
    </div>
  );
}
