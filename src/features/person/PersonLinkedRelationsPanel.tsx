/**
 * Lists partners, parents, and children with owner-only controls to change or remove links.
 * Adding new links stays on the action buttons above; non-owners see read-only rows.
 */
import { useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { COUPLE_TYPES, type CoupleRelationshipType } from "@/constants/domain";
import { writeAuditLog } from "@/lib/auditLog";
import { orderedPersonPair } from "@/lib/coupleOrder";
import { displayNameForPerson } from "@/lib/displayName";
import { supabase } from "@/lib/supabaseClient";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

type RelationOp =
  | { kind: "partner_set"; coupleId: string; otherPersonId: string }
  | { kind: "partner_type"; coupleId: string; relationshipType: CoupleRelationshipType }
  | { kind: "partner_remove"; couple: CoupleRow }
  | { kind: "parent_slot"; row: ChildParentRow; slot: 1 | 2; newParentId: string | null }
  | { kind: "unlink_child"; row: ChildParentRow };

type PersonLinkedRelationsPanelProps = {
  familyId: string;
  person: PersonRow;
  persons: PersonRow[];
  couples: CoupleRow[];
  childParents: ChildParentRow[];
  canEditOrRemoveRelations: boolean;
  onError: (message: string) => void;
};

function formatCoupleType(t: string): string {
  return t.replaceAll("_", " ");
}

export function PersonLinkedRelationsPanel({
  familyId,
  person,
  persons,
  couples,
  childParents,
  canEditOrRemoveRelations,
  onError,
}: PersonLinkedRelationsPanelProps) {
  const qc = useQueryClient();

  const personOptions = useMemo(() => {
    return [...persons]
      .filter((p) => p.id !== person.id)
      .sort((a, b) =>
        displayNameForPerson(a).localeCompare(displayNameForPerson(b), undefined, { sensitivity: "base" }),
      );
  }, [persons, person.id]);

  const activePartners = useMemo(() => {
    return couples
      .filter((c) => c.status === "active" && (c.person1_id === person.id || c.person2_id === person.id))
      .map((c) => {
        const otherId = c.person1_id === person.id ? c.person2_id : c.person1_id;
        const other = persons.find((p) => p.id === otherId) ?? null;
        return { couple: c, otherId, other };
      });
  }, [couples, persons, person.id]);

  const myChildRow = useMemo(
    () => childParents.find((c) => c.child_id === person.id),
    [childParents, person.id],
  );

  const childrenAsParent = useMemo(() => {
    const rows = childParents.filter((c) => c.parent1_id === person.id || c.parent2_id === person.id);
    const out: { row: ChildParentRow; child: PersonRow }[] = [];
    const seen = new Set<string>();
    for (const r of rows) {
      const ch = persons.find((p) => p.id === r.child_id);
      if (ch && !seen.has(ch.id)) {
        seen.add(ch.id);
        out.push({ row: r, child: ch });
      }
    }
    return out.sort((a, b) =>
      displayNameForPerson(a.child).localeCompare(displayNameForPerson(b.child), undefined, { sensitivity: "base" }),
    );
  }, [childParents, persons, person.id]);

  const hasAnyLinks =
    activePartners.length > 0 ||
    Boolean(myChildRow?.parent1_id || myChildRow?.parent2_id) ||
    childrenAsParent.length > 0;

  const relationMut = useMutation({
    mutationFn: async (op: RelationOp) => {
      if (!canEditOrRemoveRelations) throw new Error("Only the workspace owner or a family admin can change or remove links.");

      if (op.kind === "partner_set") {
        const [p1, p2] = orderedPersonPair(person.id, op.otherPersonId);
        const dup = couples.find(
          (c) =>
            c.status === "active" &&
            c.id !== op.coupleId &&
            ((c.person1_id === person.id && c.person2_id === op.otherPersonId) ||
              (c.person2_id === person.id && c.person1_id === op.otherPersonId)),
        );
        if (dup) throw new Error("That partnership already exists. Remove the other row first.");
        const before = couples.find((c) => c.id === op.coupleId);
        if (!before) throw new Error("Partnership not found.");
        const { data, error } = await supabase
          .from("couple_relationships")
          .update({ person1_id: p1, person2_id: p2 })
          .eq("id", op.coupleId)
          .select("*")
          .single();
        if (error) throw new Error(error.message);
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "couple_relationship",
          targetId: op.coupleId,
          beforeJson: before,
          afterJson: data,
        });
        return;
      }

      if (op.kind === "partner_type") {
        const before = couples.find((c) => c.id === op.coupleId);
        if (!before) throw new Error("Partnership not found.");
        const { data, error } = await supabase
          .from("couple_relationships")
          .update({ relationship_type: op.relationshipType })
          .eq("id", op.coupleId)
          .select("*")
          .single();
        if (error) throw new Error(error.message);
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "couple_relationship",
          targetId: op.coupleId,
          beforeJson: before,
          afterJson: data,
        });
        return;
      }

      if (op.kind === "partner_remove") {
        await writeAuditLog({
          familyId,
          actionType: "delete",
          targetType: "couple_relationship",
          targetId: op.couple.id,
          beforeJson: op.couple,
        });
        const { error } = await supabase.from("couple_relationships").delete().eq("id", op.couple.id);
        if (error) throw new Error(error.message);
        return;
      }

      if (op.kind === "parent_slot") {
        const { row, slot, newParentId } = op;
        if (newParentId && newParentId === person.id) throw new Error("A person cannot be their own parent.");
        const nextP1 = slot === 1 ? newParentId : row.parent1_id;
        const nextP2 = slot === 2 ? newParentId : row.parent2_id;
        if (!nextP1 && !nextP2) throw new Error("At least one parent must remain.");
        if (nextP1 && nextP2 && nextP1 === nextP2) throw new Error("Parents must be two different people.");
        const before = { ...row };
        const upd =
          slot === 1
            ? {
                parent1_id: newParentId,
                parent1_lineage_type: newParentId ? row.parent1_lineage_type ?? "biological" : null,
              }
            : {
                parent2_id: newParentId,
                parent2_lineage_type: newParentId ? row.parent2_lineage_type ?? "biological" : null,
              };
        const { data, error } = await supabase
          .from("child_parent_relationships")
          .update({
            ...upd,
            household_type: nextP1 && nextP2 ? ("nuclear" as const) : ("single_parent" as const),
          })
          .eq("id", row.id)
          .select("*")
          .single();
        if (error) throw new Error(error.message);
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "child_parent_relationship",
          targetId: row.id,
          beforeJson: before,
          afterJson: data,
        });
        return;
      }

      if (op.kind === "unlink_child") {
        const row = op.row;
        const p1 = row.parent1_id === person.id ? null : row.parent1_id;
        const p2 = row.parent2_id === person.id ? null : row.parent2_id;
        if (!p1 && !p2) {
          await writeAuditLog({
            familyId,
            actionType: "delete",
            targetType: "child_parent_relationship",
            targetId: row.id,
            beforeJson: row,
          });
          const { error } = await supabase.from("child_parent_relationships").delete().eq("id", row.id);
          if (error) throw new Error(error.message);
          return;
        }
        const before = { ...row };
        const { data, error } = await supabase
          .from("child_parent_relationships")
          .update({
            parent1_id: p1,
            parent2_id: p2,
            parent1_lineage_type: p1 ? row.parent1_lineage_type : null,
            parent2_lineage_type: p2 ? row.parent2_lineage_type : null,
            household_type: p1 && p2 ? ("nuclear" as const) : ("single_parent" as const),
          })
          .eq("id", row.id)
          .select("*")
          .single();
        if (error) throw new Error(error.message);
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "child_parent_relationship",
          targetId: row.id,
          beforeJson: before,
          afterJson: data,
        });
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
    },
    onError: (e: Error) => onError(e.message),
  });

  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-0)] p-3">
      <h3 className="text-sm font-semibold text-[var(--color-text)]">Linked relationships</h3>
      <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
        {canEditOrRemoveRelations
          ? "Change partners, parent slots, or remove links. Adding new people still uses the buttons above."
          : "Only the workspace owner or family admins can change or remove existing links. You can still add new links if you have edit access."}
      </p>

      {!hasAnyLinks ? (
        <p className="mt-2 text-xs text-[var(--color-text-muted)]">
          No partners, parents, or children linked yet. When they are, the workspace owner or family admins can adjust
          them here.
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          {activePartners.length > 0 ? (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">Partners</p>
              <ul className="mt-2 space-y-3">
                {activePartners.map(({ couple, otherId }) => (
                  <li
                    key={couple.id}
                    className="flex flex-col gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] p-2 sm:flex-row sm:flex-wrap sm:items-end"
                  >
                    <label className="min-w-0 flex-1 text-xs">
                      <span className="text-[var(--color-text-muted)]">Linked person</span>
                      <Select
                        className="mt-1 !min-h-9 !text-sm"
                        value={otherId}
                        disabled={!canEditOrRemoveRelations || relationMut.isPending}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (!v || v === otherId) return;
                          relationMut.mutate({ kind: "partner_set", coupleId: couple.id, otherPersonId: v });
                        }}
                      >
                        {personOptions.map((p) => (
                          <option key={p.id} value={p.id}>
                            {displayNameForPerson(p)}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label className="min-w-0 flex-1 text-xs">
                      <span className="text-[var(--color-text-muted)]">Relationship</span>
                      <Select
                        className="mt-1 !min-h-9 !text-sm"
                        value={couple.relationship_type}
                        disabled={!canEditOrRemoveRelations || relationMut.isPending}
                        onChange={(e) =>
                          relationMut.mutate({
                            kind: "partner_type",
                            coupleId: couple.id,
                            relationshipType: e.target.value as CoupleRelationshipType,
                          })
                        }
                      >
                        {COUPLE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {formatCoupleType(t)}
                          </option>
                        ))}
                      </Select>
                    </label>
                    {canEditOrRemoveRelations ? (
                      <Button
                        type="button"
                        variant="destructive"
                        className="!min-h-9 shrink-0 text-xs"
                        disabled={relationMut.isPending}
                        onClick={() => {
                          if (window.confirm("Remove this partnership from the tree?")) {
                            relationMut.mutate({ kind: "partner_remove", couple });
                          }
                        }}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {myChildRow ? (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                Parents (you are the child in this row)
              </p>
              <div className="mt-2 space-y-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] p-2">
                {([1, 2] as const).map((slot) => {
                  const id = slot === 1 ? myChildRow.parent1_id : myChildRow.parent2_id;
                  const label = slot === 1 ? "Parent 1" : "Parent 2";
                  const otherId = slot === 1 ? myChildRow.parent2_id : myChildRow.parent1_id;
                  const canClear = Boolean(id) && Boolean(otherId);
                  return (
                    <label key={slot} className="block text-xs">
                      <span className="text-[var(--color-text-muted)]">{label}</span>
                      <Select
                        className="mt-1 !min-h-9 !text-sm"
                        value={id ?? ""}
                        disabled={!canEditOrRemoveRelations || relationMut.isPending}
                        onChange={(e) => {
                          const v = e.target.value;
                          const newId = v.length === 0 ? null : v;
                          if (newId === id) return;
                          if (!newId && !canClear) return;
                          relationMut.mutate({ kind: "parent_slot", row: myChildRow, slot, newParentId: newId });
                        }}
                      >
                        <option value="">{canClear ? "— None —" : "—"}</option>
                        {personOptions.map((p) => (
                          <option key={p.id} value={p.id}>
                            {displayNameForPerson(p)}
                          </option>
                        ))}
                      </Select>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          {childrenAsParent.length > 0 ? (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                Children (you are listed as a parent)
              </p>
              <ul className="mt-2 space-y-2">
                {childrenAsParent.map(({ row, child }) => (
                  <li
                    key={child.id}
                    className="flex flex-col gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] p-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="text-sm text-[var(--color-text)]">{displayNameForPerson(child)}</span>
                    {canEditOrRemoveRelations ? (
                      <Button
                        type="button"
                        variant="secondary"
                        className="!min-h-9 shrink-0 text-xs"
                        disabled={relationMut.isPending}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Remove your parent link to ${displayNameForPerson(child)}? Their profile stays; only this link is removed.`,
                            )
                          ) {
                            relationMut.mutate({ kind: "unlink_child", row });
                          }
                        }}
                      >
                        Remove my link
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
