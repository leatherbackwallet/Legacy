import type { Edge, Node } from "@xyflow/react";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";
import { displayNameForPerson } from "@/lib/displayName";

export type PersonNodeData = {
  person: PersonRow;
  label: string;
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

function activeSpouseId(focusId: string, couples: CoupleRow[]): string | null {
  const hit = couples.find(
    (c) =>
      c.status === "active" &&
      (c.person1_id === focusId || c.person2_id === focusId),
  );
  if (!hit) return null;
  return hit.person1_id === focusId ? hit.person2_id : hit.person1_id;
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
  const centerIds = spouseId && personsById.has(spouseId) ? [focus, spouseId] : [focus];
  const children = collectChildren(focus, cprs).filter((id) => personsById.has(id));

  const nodes: Node<PersonNodeData>[] = [
    ...placeRow(
      parents.map((p) => p.id),
      personsById,
      0,
    ),
    ...placeRow(centerIds, personsById, Y_GAP),
    ...placeRow(children, personsById, Y_GAP * 2),
  ];

  const edges: Edge[] = [];

  for (const p of parents) {
    edges.push({
      id: `pc-${p.id}-${focus}`,
      source: p.id,
      target: focus,
      label: p.lineage && p.lineage !== "biological" ? p.lineage : undefined,
      style: { stroke: "var(--color-border)" },
    });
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
      label: c?.relationship_type.replaceAll("_", " "),
      style: { stroke: "var(--color-accent)" },
    });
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
