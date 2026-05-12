import type { Edge, Node } from "@xyflow/react";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";
import { displayNameForPerson } from "@/lib/displayName";

export type PersonNodeData = {
  person: PersonRow;
  label: string;
  /** Person has no couple or parent-child rows; shown apart from the main subgraph. */
  floating?: boolean;
  /** Tree search: non-matching cards are visually de-emphasized. */
  searchDimmed?: boolean;
  searchActive?: boolean;
  /** Edge hover/click: this person is an endpoint of the active edge. */
  edgeEndpointHighlight?: boolean;
  /** Edge hover/click: another edge is active and this person is not an endpoint. */
  edgeDimmed?: boolean;
};

const X_GAP = 220;
/**
 * Person card width — keep in sync with `PersonFlowNode` (`w-[180px]`).
 * Row positions use the node’s top-left `x`, so the space between adjacent origins must be ≥ width or cards overlap.
 */
const PERSON_CARD_WIDTH_PX = 180;
/** Visible breathing room between spouse / co-parent cards on the same row. */
const COUPLE_CARD_AIR_PX = 36;
const COUPLE_PAIR_GAP = PERSON_CARD_WIDTH_PX + COUPLE_CARD_AIR_PX;
const Y_GAP = 160;

/** Parent → child edges attach bottom of parent to top of child (see PersonFlowNode handles). */
export const HANDLE_PARENT_TOP = "from-parents";
export const HANDLE_CHILD_BOTTOM = "to-children";

/** Pastel edge strokes (tokens in index.css). */
const EDGE_PARENT_CHILD = { stroke: "var(--tree-edge-parent-child)", strokeWidth: 2 } as const;
const EDGE_SPOUSE = {
  stroke: "var(--tree-edge-spouse)",
  strokeWidth: 2.5,
  labelStyle: {
    fill: "var(--tree-edge-spouse)",
    fontSize: 11,
    fontWeight: 600,
  },
  labelBgStyle: {
    fill: "color-mix(in oklch, var(--tree-edge-spouse) 22%, var(--color-surface-0))",
  },
} as const;
const EDGE_SPOUSE_IMPLIED = {
  stroke: "var(--tree-edge-spouse)",
  strokeWidth: 2.5,
  strokeDasharray: "6 4",
  labelStyle: {
    fill: "var(--tree-edge-spouse)",
    fontSize: 11,
    fontWeight: 600,
  },
  labelBgStyle: {
    fill: "color-mix(in oklch, var(--tree-edge-spouse) 22%, var(--color-surface-0))",
  },
} as const;
const EDGE_SIBLING = {
  stroke: "var(--tree-edge-sibling)",
  strokeWidth: 2,
  strokeDasharray: "6 4",
} as const;

function collectParents(
  focusId: string,
  cprs: ChildParentRow[],
): { id: string; lineage?: string }[] {
  const row = cprs.find((c) => c.child_id === focusId);
  if (!row) return [];
  const out: { id: string; lineage?: string }[] = [];
  if (row.parent1_id) {
    out.push({
      id: row.parent1_id,
      lineage: row.parent1_lineage_type ?? undefined,
    });
  }
  if (row.parent2_id) {
    out.push({
      id: row.parent2_id,
      lineage: row.parent2_lineage_type ?? undefined,
    });
  }
  return out;
}

function collectChildren(focusId: string, cprs: ChildParentRow[]): string[] {
  const ids = new Set<string>();
  for (const c of cprs) {
    if (c.parent1_id === focusId || c.parent2_id === focusId) {
      ids.add(c.child_id);
    }
  }
  return [...ids];
}

/** Same multiset of parent ids (order-insensitive); used to find full siblings. */
function parentLinkKey(row: ChildParentRow | undefined): string | null {
  if (!row) return null;
  const parts = [row.parent1_id, row.parent2_id].filter(Boolean).sort() as string[];
  if (parts.length === 0) return null;
  return parts.join("|");
}

/** Other children who share exactly the same parent set as `focusId` (full siblings). */
function collectFullSiblingIds(
  focusId: string,
  cprs: ChildParentRow[],
  personsById: Map<string, PersonRow>,
): string[] {
  const myKey = parentLinkKey(cprs.find((c) => c.child_id === focusId));
  if (!myKey) return [];
  const out = new Set<string>();
  for (const row of cprs) {
    if (row.child_id === focusId) continue;
    if (parentLinkKey(row) !== myKey) continue;
    if (personsById.has(row.child_id)) out.add(row.child_id);
  }
  return [...out].sort((a, b) => {
    const pa = personsById.get(a);
    const pb = personsById.get(b);
    const da = pa ? displayNameForPerson(pa) : a;
    const db = pb ? displayNameForPerson(pb) : b;
    return da.localeCompare(db, undefined, { sensitivity: "base" });
  });
}

function activeSpouseId(focusId: string, couples: CoupleRow[]): string | null {
  const hit = couples.find(
    (c) =>
      c.status === "active" &&
      (c.person1_id === focusId || c.person2_id === focusId),
  );
  if (!hit) return null;
  return hit.person1_id === focusId ? hit.person2_id : hit.person1_id;
}

function findActiveCoupleBetween(a: string, b: string, couples: CoupleRow[]): CoupleRow | undefined {
  return couples.find(
    (c) =>
      c.status === "active" &&
      ((c.person1_id === a && c.person2_id === b) || (c.person1_id === b && c.person2_id === a)),
  );
}

function placeRowVariableGaps(
  personIds: string[],
  persons: Map<string, PersonRow>,
  y: number,
  segmentGapFn: (leftId: string, rightId: string) => number,
): Node<PersonNodeData>[] {
  const n = personIds.length;
  if (n === 0) return [];
  const gaps: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    gaps.push(segmentGapFn(personIds[i]!, personIds[i + 1]!));
  }
  const total = gaps.reduce((a, b) => a + b, 0);
  let x = -total / 2;
  const nodes: Node<PersonNodeData>[] = [];
  for (let i = 0; i < n; i++) {
    const id = personIds[i]!;
    const p = persons.get(id);
    if (!p) continue;
    if (i > 0) x += gaps[i - 1]!;
    nodes.push({
      id,
      type: "person",
      position: { x, y },
      data: { person: p, label: displayNameForPerson(p) },
    });
  }
  return nodes;
}

function placeRow(personIds: string[], persons: Map<string, PersonRow>, y: number): Node<PersonNodeData>[] {
  return placeRowVariableGaps(personIds, persons, y, () => X_GAP);
}

function xByIdFromNodes(nodes: Node<PersonNodeData>[]): Map<string, number> {
  return new Map(nodes.map((n) => [n.id, n.position.x]));
}

function yByIdFromNodes(nodes: Node<PersonNodeData>[]): Map<string, number> {
  return new Map(nodes.map((n) => [n.id, n.position.y]));
}

/** Couple line: always from the visually left person’s right handle to the right person’s left handle. */
function orderCoupleSourceTarget(
  aId: string,
  bId: string,
  xMap: Map<string, number>,
): { source: string; target: string } {
  const ax = xMap.get(aId) ?? 0;
  const bx = xMap.get(bId) ?? 0;
  return ax <= bx ? { source: aId, target: bId } : { source: bId, target: aId };
}

/** Sibling edges use lateral handles only (not top/bottom). */
function siblingEdgeHandles(
  sourceId: string,
  targetId: string,
  xMap: Map<string, number>,
): { sourceHandle: string; targetHandle: string } {
  const sx = xMap.get(sourceId) ?? 0;
  const tx = xMap.get(targetId) ?? 0;
  if (sx <= tx) return { sourceHandle: "right-out", targetHandle: "left-in" };
  return { sourceHandle: "left-out", targetHandle: "right-in" };
}

const PARENT_CHILD_HANDLES = {
  sourceHandle: HANDLE_CHILD_BOTTOM,
  targetHandle: HANDLE_PARENT_TOP,
} as const;

/** Lateral marriage / co-parent connectors: left person’s right → right person’s left. */
const SPOUSE_HANDLES = {
  sourceHandle: "right-out",
  targetHandle: "left-in",
} as const;


/** Grandparents of `focusId`, ordered by parent1 then parent2 of focus, each parent's parents in slot order. */
function collectGrandparentIdsOrdered(
  focusId: string,
  cprs: ChildParentRow[],
  personsById: Map<string, PersonRow>,
): string[] {
  const row = cprs.find((c) => c.child_id === focusId);
  if (!row) return [];
  const parentIds = [row.parent1_id, row.parent2_id].filter(Boolean) as string[];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const pid of parentIds) {
    if (!personsById.has(pid)) continue;
    const pr = cprs.find((c) => c.child_id === pid);
    if (!pr) continue;
    for (const gid of [pr.parent1_id, pr.parent2_id]) {
      if (!gid || !personsById.has(gid) || seen.has(gid)) continue;
      seen.add(gid);
      out.push(gid);
    }
  }
  return out;
}

export function buildFocusLayout(
  focusId: string | null,
  persons: PersonRow[],
  couples: CoupleRow[],
  cprs: ChildParentRow[],
): { nodes: Node<PersonNodeData>[]; edges: Edge[] } {
  const personsById = new Map(persons.map((p) => [p.id, p]));
  const focus = focusId && personsById.has(focusId) ? focusId : persons[0]?.id ?? null;
  if (!focus) {
    return { nodes: [], edges: [] };
  }

  const parents = collectParents(focus, cprs).filter((p) => personsById.has(p.id));
  const focusParentIdSet = new Set(parents.map((p) => p.id));
  const spouseId = activeSpouseId(focus, couples);
  const spouseParentsRaw = spouseId ? collectParents(spouseId, cprs) : [];
  const spouseParents = spouseParentsRaw.filter(
    (p) => personsById.has(p.id) && p.id !== focus && !focusParentIdSet.has(p.id),
  );
  const hasSpouseParents = spouseParents.length > 0;
  const siblingIds = collectFullSiblingIds(focus, cprs, personsById);
  const centerIds = [
    focus,
    ...(spouseId && personsById.has(spouseId) ? [spouseId] : []),
    ...siblingIds,
  ];
  const children = collectChildren(focus, cprs).filter((id) => personsById.has(id));
  const gpIds = collectGrandparentIdsOrdered(focus, cprs, personsById);
  const hasGp = gpIds.length > 0;
  const myRow = cprs.find((c) => c.child_id === focus);
  const spouseCprRow = spouseId ? cprs.find((c) => c.child_id === spouseId) : undefined;

  let y = 0;
  const nodes: Node<PersonNodeData>[] = [];
  if (hasGp) {
    nodes.push(...placeRow(gpIds, personsById, y));
    y += Y_GAP;
  }
  const parentIds = parents.map((p) => p.id);
  nodes.push(
    ...placeRowVariableGaps(parentIds, personsById, y, (a, b) => {
      const implied =
        (myRow?.parent1_id === a && myRow?.parent2_id === b) ||
        (myRow?.parent1_id === b && myRow?.parent2_id === a);
      const coupled = Boolean(findActiveCoupleBetween(a, b, couples)) || implied;
      return coupled ? COUPLE_PAIR_GAP : X_GAP;
    }),
  );
  y += Y_GAP;
  if (hasSpouseParents) {
    const spIds = spouseParents.map((p) => p.id);
    nodes.push(
      ...placeRowVariableGaps(spIds, personsById, y, (a, b) => {
        const implied =
          (spouseCprRow?.parent1_id === a && spouseCprRow?.parent2_id === b) ||
          (spouseCprRow?.parent1_id === b && spouseCprRow?.parent2_id === a);
        const coupled = Boolean(findActiveCoupleBetween(a, b, couples)) || implied;
        return coupled ? COUPLE_PAIR_GAP : X_GAP;
      }),
    );
    y += Y_GAP;
  }
  nodes.push(
    ...placeRowVariableGaps(centerIds, personsById, y, (a, b) => {
      const spousePair =
        Boolean(spouseId) &&
        ((a === focus && b === spouseId) || (a === spouseId && b === focus));
      return spousePair ? COUPLE_PAIR_GAP : X_GAP;
    }),
  );
  y += Y_GAP;
  nodes.push(...placeRow(children, personsById, y));

  const edges: Edge[] = [];
  const xMap = xByIdFromNodes(nodes);

  for (const par of parents) {
    const pr = cprs.find((c) => c.child_id === par.id);
    if (pr) {
      for (const gpid of [pr.parent1_id, pr.parent2_id]) {
        if (!gpid || !personsById.has(gpid)) continue;
        edges.push({
          id: `gpc-${gpid}-${par.id}`,
          source: gpid,
          target: par.id,
          ...PARENT_CHILD_HANDLES,
          style: { ...EDGE_PARENT_CHILD },
        });
      }
    }
  }

  for (const p of parents) {
    edges.push({
      id: `pc-${p.id}-${focus}`,
      source: p.id,
      target: focus,
      ...PARENT_CHILD_HANDLES,
      label: p.lineage && p.lineage !== "biological" ? p.lineage : undefined,
      style: { ...EDGE_PARENT_CHILD },
    });
    for (const sid of siblingIds) {
      const sibRow = cprs.find((c) => c.child_id === sid);
      const lineage =
        sibRow?.parent1_id === p.id
          ? sibRow.parent1_lineage_type
          : sibRow?.parent2_id === p.id
            ? sibRow.parent2_lineage_type
            : undefined;
      edges.push({
        id: `pc-${p.id}-${sid}`,
        source: p.id,
        target: sid,
        ...PARENT_CHILD_HANDLES,
        label: lineage && lineage !== "biological" ? lineage : undefined,
        style: { ...EDGE_PARENT_CHILD },
      });
    }
  }

  if (spouseId && hasSpouseParents) {
    for (const par of spouseParents) {
      const pr = cprs.find((c) => c.child_id === par.id);
      if (pr) {
        for (const gpid of [pr.parent1_id, pr.parent2_id]) {
          if (!gpid || !personsById.has(gpid)) continue;
          edges.push({
            id: `gpc-sp-${gpid}-${par.id}`,
            source: gpid,
            target: par.id,
            ...PARENT_CHILD_HANDLES,
            style: { ...EDGE_PARENT_CHILD },
          });
        }
      }
      edges.push({
        id: `pc-sp-inlaw-${par.id}-${spouseId}`,
        source: par.id,
        target: spouseId,
        ...PARENT_CHILD_HANDLES,
        label: par.lineage && par.lineage !== "biological" ? par.lineage : undefined,
        style: { ...EDGE_PARENT_CHILD },
      });
    }
    if (spouseParents.length === 2) {
      const [sa, sb] = [spouseParents[0]!.id, spouseParents[1]!.id];
      const spCouple = findActiveCoupleBetween(sa, sb, couples);
      if (spCouple) {
        const { source: sSrc, target: sTgt } = orderCoupleSourceTarget(
          spCouple.person1_id,
          spCouple.person2_id,
          xMap,
        );
        edges.push({
          id: `spouse-parents-couple-${sa}-${sb}`,
          source: sSrc,
          target: sTgt,
          ...SPOUSE_HANDLES,
          label: spCouple.relationship_type.replaceAll("_", " "),
          style: { ...EDGE_SPOUSE },
          data: { treeEdgeKind: "spouse" as const },
        });
      } else if (spouseCprRow?.parent1_id === sa && spouseCprRow?.parent2_id === sb) {
        const { source: sSrc, target: sTgt } = orderCoupleSourceTarget(sa, sb, xMap);
        edges.push({
          id: `spouse-parents-implied-${sa}-${sb}`,
          source: sSrc,
          target: sTgt,
          ...SPOUSE_HANDLES,
          label: "Co-parents",
          style: { ...EDGE_SPOUSE_IMPLIED },
          data: { treeEdgeKind: "spouse" as const },
        });
      }
    }
  }

  if (spouseId) {
    const c = couples.find(
      (x) =>
        x.status === "active" &&
        ((x.person1_id === focus && x.person2_id === spouseId) ||
          (x.person2_id === focus && x.person1_id === spouseId)),
    );
    const { source: sSrc, target: sTgt } = orderCoupleSourceTarget(focus, spouseId, xMap);
    edges.push({
      id: `spouse-${focus}-${spouseId}`,
      source: sSrc,
      target: sTgt,
      ...SPOUSE_HANDLES,
      label: c?.relationship_type?.replaceAll("_", " "),
      style: { ...EDGE_SPOUSE },
      data: { treeEdgeKind: "spouse" as const },
    });
  }

  for (const sid of siblingIds) {
    edges.push({
      id: `sib-${focus}-${sid}`,
      source: focus,
      target: sid,
      ...siblingEdgeHandles(focus, sid, xMap),
      style: { ...EDGE_SIBLING },
      data: { treeEdgeKind: "sibling" as const },
    });
  }

  if (parents.length === 2) {
    const [pa, pb] = [parents[0]!.id, parents[1]!.id];
    const pc = findActiveCoupleBetween(pa, pb, couples);
    if (pc) {
      const { source: sSrc, target: sTgt } = orderCoupleSourceTarget(pc.person1_id, pc.person2_id, xMap);
      edges.push({
        id: `parents-couple-${pa}-${pb}`,
        source: sSrc,
        target: sTgt,
        ...SPOUSE_HANDLES,
        label: pc.relationship_type.replaceAll("_", " "),
        style: { ...EDGE_SPOUSE },
        data: { treeEdgeKind: "spouse" as const },
      });
    } else if (myRow?.parent1_id === pa && myRow?.parent2_id === pb) {
      const { source: sSrc, target: sTgt } = orderCoupleSourceTarget(pa, pb, xMap);
      edges.push({
        id: `parents-implied-${pa}-${pb}`,
        source: sSrc,
        target: sTgt,
        ...SPOUSE_HANDLES,
        label: "Co-parents",
        style: { ...EDGE_SPOUSE_IMPLIED },
        data: { treeEdgeKind: "spouse" as const },
      });
    }
  }

  /** Each child row may list two parents; draw both (not only the focused person) so shared children match the data. */
  const childParentEdgeKeys = new Set<string>();
  for (const childId of children) {
    const row = cprs.find((c) => c.child_id === childId);
    if (!row) continue;
    for (const pid of [row.parent1_id, row.parent2_id] as (string | null)[]) {
      if (!pid || !personsById.has(pid)) continue;
      const dedupeKey = `${pid}->${childId}`;
      if (childParentEdgeKeys.has(dedupeKey)) continue;
      childParentEdgeKeys.add(dedupeKey);
      const lineage =
        row.parent1_id === pid
          ? row.parent1_lineage_type
          : row.parent2_id === pid
            ? row.parent2_lineage_type
            : undefined;
      edges.push({
        id: `pc-${pid}-${childId}`,
        source: pid,
        target: childId,
        ...PARENT_CHILD_HANDLES,
        label: lineage && lineage !== "biological" ? lineage : undefined,
        style: { ...EDGE_PARENT_CHILD },
      });
    }
  }

  /** Full siblings among the focus person's children (same parent multiset on each child's CPR row). */
  const sortedChildren = [...children].sort((a, b) => {
    const na = personsById.get(a);
    const nb = personsById.get(b);
    const da = na ? displayNameForPerson(na) : a;
    const db = nb ? displayNameForPerson(nb) : b;
    return da.localeCompare(db, undefined, { sensitivity: "base" });
  });
  for (let i = 0; i < sortedChildren.length; i++) {
    for (let j = i + 1; j < sortedChildren.length; j++) {
      const a = sortedChildren[i]!;
      const b = sortedChildren[j]!;
      const ka = parentLinkKey(cprs.find((c) => c.child_id === a));
      const kb = parentLinkKey(cprs.find((c) => c.child_id === b));
      if (!ka || ka !== kb) continue;
      const [left, right] = a <= b ? [a, b] : [b, a];
      edges.push({
        id: `sib-child-${left}-${right}`,
        source: a,
        target: b,
        ...siblingEdgeHandles(a, b, xMap),
        style: { ...EDGE_SIBLING },
        data: { treeEdgeKind: "sibling" as const },
      });
    }
  }

  return { nodes, edges };
}

/**
 * Full workspace map: every person in `persons` with all couple and parent–child edges among them.
 * Use when the user wants to see everyone in this workspace, not only the ego-network around one person.
 */
export function buildWorkspaceOverviewLayout(
  persons: PersonRow[],
  couples: CoupleRow[],
  cprs: ChildParentRow[],
): { nodes: Node<PersonNodeData>[]; edges: Edge[] } {
  const byId = new Map(persons.map((p) => [p.id, p]));
  if (persons.length === 0) {
    return { nodes: [], edges: [] };
  }
  const sorted = [...persons].sort((a, b) =>
    displayNameForPerson(a).localeCompare(displayNameForPerson(b), undefined, { sensitivity: "base" }),
  );
  const cols = Math.max(1, Math.ceil(Math.sqrt(sorted.length)));
  const colW = 200;
  const rowH = 130;
  const nodes: Node<PersonNodeData>[] = sorted.map((p, i) => ({
    id: p.id,
    type: "person",
    position: { x: (i % cols) * colW, y: Math.floor(i / cols) * rowH },
    data: { person: p, label: displayNameForPerson(p) },
  }));
  const edges: Edge[] = [];
  const xMap = xByIdFromNodes(nodes);
  const yMap = yByIdFromNodes(nodes);
  for (const c of couples.filter((x) => x.status === "active")) {
    if (!byId.has(c.person1_id) || !byId.has(c.person2_id)) continue;
    const { source: sSrc, target: sTgt } = orderCoupleSourceTarget(c.person1_id, c.person2_id, xMap);
    edges.push({
      id: `ws-c-${c.id}`,
      source: sSrc,
      target: sTgt,
      ...SPOUSE_HANDLES,
      label: c.relationship_type.replaceAll("_", " "),
      style: { ...EDGE_SPOUSE },
      data: { treeEdgeKind: "spouse" as const },
    });
  }
  for (const r of cprs) {
    if (r.parent1_id && byId.has(r.parent1_id) && byId.has(r.child_id)) {
      const py = yMap.get(r.parent1_id) ?? 0;
      const cy = yMap.get(r.child_id) ?? 0;
      edges.push({
        id: `ws-p1-${r.id}`,
        source: r.parent1_id,
        target: r.child_id,
        ...(py <= cy ? PARENT_CHILD_HANDLES : {}),
        label:
          r.parent1_lineage_type && r.parent1_lineage_type !== "biological"
            ? r.parent1_lineage_type
            : undefined,
        style: { ...EDGE_PARENT_CHILD },
      });
    }
    if (r.parent2_id && byId.has(r.parent2_id) && byId.has(r.child_id)) {
      const py = yMap.get(r.parent2_id) ?? 0;
      const cy = yMap.get(r.child_id) ?? 0;
      edges.push({
        id: `ws-p2-${r.id}`,
        source: r.parent2_id,
        target: r.child_id,
        ...(py <= cy ? PARENT_CHILD_HANDLES : {}),
        label:
          r.parent2_lineage_type && r.parent2_lineage_type !== "biological"
            ? r.parent2_lineage_type
            : undefined,
        style: { ...EDGE_PARENT_CHILD },
      });
    }
  }
  return { nodes, edges };
}

/** X origin for unlinked people; keep closer to the main tree so default zoom often includes them. */
const FLOAT_ORIGIN_X = 340;
const FLOAT_COL_W = 200;
const FLOAT_ROW_H = 130;
const FLOAT_COLS = 2;

/** Place people with no relationship edges to the side; no edges to the main layout. */
export function mergeMainLayoutWithFloating(
  main: { nodes: Node<PersonNodeData>[]; edges: Edge[] },
  floatingPersonIds: string[],
  personsById: Map<string, PersonRow>,
): { nodes: Node<PersonNodeData>[]; edges: Edge[] } {
  const mainIds = new Set(main.nodes.map((n) => n.id));
  const toPlace = floatingPersonIds.filter((id) => !mainIds.has(id) && personsById.has(id));
  const floatNodes: Node<PersonNodeData>[] = toPlace.map((id, i) => {
    const person = personsById.get(id)!;
    const col = i % FLOAT_COLS;
    const row = Math.floor(i / FLOAT_COLS);
    return {
      id,
      type: "person",
      position: { x: FLOAT_ORIGIN_X + col * FLOAT_COL_W, y: row * FLOAT_ROW_H },
      data: {
        person,
        label: displayNameForPerson(person),
        floating: true,
      },
    };
  });
  return { nodes: [...main.nodes, ...floatNodes], edges: main.edges };
}
