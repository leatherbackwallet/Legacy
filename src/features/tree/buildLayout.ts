import type { Edge, Node } from "@xyflow/react";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";
import { displayNameForPerson } from "@/lib/displayName";

export type PersonNodeData = {
  person: PersonRow;
  label: string;
  /** Person has no couple or parent-child rows; shown apart from the main subgraph. */
  floating?: boolean;
};

const X_GAP = 220;
const Y_GAP = 160;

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

function placeRow(personIds: string[], persons: Map<string, PersonRow>, y: number): Node<PersonNodeData>[] {
  const nodes: Node<PersonNodeData>[] = [];
  const n = personIds.length;
  personIds.forEach((id, i) => {
    const p = persons.get(id);
    if (!p) return;
    const x = (i - (n - 1) / 2) * X_GAP;
    nodes.push({
      id,
      type: "person",
      position: { x, y },
      data: { person: p, label: displayNameForPerson(p) },
    });
  });
  return nodes;
}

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
  const spouseId = activeSpouseId(focus, couples);
  const siblingIds = collectFullSiblingIds(focus, cprs, personsById);
  const centerIds = [
    focus,
    ...(spouseId && personsById.has(spouseId) ? [spouseId] : []),
    ...siblingIds,
  ];
  const children = collectChildren(focus, cprs).filter((id) => personsById.has(id));
  const gpIds = collectGrandparentIdsOrdered(focus, cprs, personsById);
  const hasGp = gpIds.length > 0;
  const yParents = hasGp ? Y_GAP : 0;
  const yCenter = hasGp ? Y_GAP * 2 : Y_GAP;
  const yChildren = hasGp ? Y_GAP * 3 : Y_GAP * 2;

  const nodes: Node<PersonNodeData>[] = [
    ...(hasGp ? placeRow(gpIds, personsById, 0) : []),
    ...placeRow(
      parents.map((p) => p.id),
      personsById,
      yParents,
    ),
    ...placeRow(centerIds, personsById, yCenter),
    ...placeRow(children, personsById, yChildren),
  ];

  const edges: Edge[] = [];
  const myRow = cprs.find((c) => c.child_id === focus);

  for (const par of parents) {
    const pr = cprs.find((c) => c.child_id === par.id);
    if (pr) {
      for (const gpid of [pr.parent1_id, pr.parent2_id]) {
        if (!gpid || !personsById.has(gpid)) continue;
        edges.push({
          id: `gpc-${gpid}-${par.id}`,
          source: gpid,
          target: par.id,
          style: { stroke: "var(--color-border)" },
        });
      }
    }
  }

  for (const p of parents) {
    edges.push({
      id: `pc-${p.id}-${focus}`,
      source: p.id,
      target: focus,
      label: p.lineage && p.lineage !== "biological" ? p.lineage : undefined,
      style: { stroke: "var(--color-border)" },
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
        label: lineage && lineage !== "biological" ? lineage : undefined,
        style: { stroke: "var(--color-border)" },
      });
    }
  }

  if (spouseId) {
    const c = couples.find(
      (x) =>
        x.status === "active" &&
        ((x.person1_id === focus && x.person2_id === spouseId) ||
          (x.person2_id === focus && x.person1_id === spouseId)),
    );
    edges.push({
      id: `spouse-${focus}-${spouseId}`,
      source: focus,
      target: spouseId,
      sourceHandle: "spouse-out",
      targetHandle: "spouse-in",
      label: c?.relationship_type?.replaceAll("_", " "),
      style: { stroke: "var(--color-accent)" },
    });
  }

  if (parents.length === 2) {
    const [pa, pb] = [parents[0]!.id, parents[1]!.id];
    const pc = findActiveCoupleBetween(pa, pb, couples);
    if (pc) {
      edges.push({
        id: `parents-couple-${pa}-${pb}`,
        source: pc.person1_id,
        target: pc.person2_id,
        sourceHandle: "spouse-out",
        targetHandle: "spouse-in",
        label: pc.relationship_type.replaceAll("_", " "),
        style: { stroke: "var(--color-accent)" },
      });
    } else if (myRow?.parent1_id === pa && myRow?.parent2_id === pb) {
      edges.push({
        id: `parents-implied-${pa}-${pb}`,
        source: pa,
        target: pb,
        sourceHandle: "spouse-out",
        targetHandle: "spouse-in",
        label: "Co-parents",
        style: { stroke: "var(--color-accent)", strokeDasharray: "6 4" },
      });
    }
  }

  for (const childId of children) {
    edges.push({
      id: `cp-${focus}-${childId}`,
      source: focus,
      target: childId,
      style: { stroke: "var(--color-border)" },
    });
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
