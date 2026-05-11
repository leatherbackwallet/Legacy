import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { COUPLE_TYPES, LINEAGE_TYPES, type CoupleRelationshipType, type LineageType } from "@/constants/domain";
import { writeAuditLog } from "@/lib/auditLog";
import { orderedPersonPair } from "@/lib/coupleOrder";
import { displayNameForPerson } from "@/lib/displayName";
import { supabase } from "@/lib/supabaseClient";
import { personFormSchema, type PersonFormValues } from "@/features/person/personSchema";
import type { ChildParentRow, CoupleRow, FamilyBranchRow, PersonRow } from "@/types/database";
import { canAddPerson, canDeletePerson, canEditTree } from "@/utils/role";
import type { FamilyRole } from "@/hooks/useFamilyWorkspace";

type PersonSheetProps = {
  open: boolean;
  onClose: () => void;
  familyId: string;
  userId: string;
  role: FamilyRole;
  mode: "create" | "edit";
  person: PersonRow | null;
  persons: PersonRow[];
  couples: CoupleRow[];
  childParents: ChildParentRow[];
  branches: FamilyBranchRow[];
  /** When non-empty, user may only tag people to these branches (RLS). Owner passes []. */
  restrictedBranchIds: string[];
};

const emptyDefaults: PersonFormValues = {
  first_name: "",
  last_name: "",
  family_name: "",
  preferred_name: "",
  maiden_name: "",
  nickname: "",
  gender: "",
  pronouns: "",
  living_status: "unknown",
  birth_date: "",
  death_date: "",
  birth_place: "",
  death_place: "",
  phone_number: "",
  email: "",
  address: "",
  short_bio: "",
  visibility_level: "family",
  primary_branch_id: "",
};

function toForm(p: PersonRow): PersonFormValues {
  return {
    first_name: p.first_name,
    last_name: p.last_name,
    family_name: p.family_name ?? "",
    preferred_name: p.preferred_name ?? "",
    maiden_name: p.maiden_name ?? "",
    nickname: p.nickname ?? "",
    gender: p.gender ?? "",
    pronouns: p.pronouns ?? "",
    living_status: p.living_status,
    birth_date: p.birth_date ?? "",
    death_date: p.death_date ?? "",
    birth_place: p.birth_place ?? "",
    death_place: p.death_place ?? "",
    phone_number: p.phone_number ?? "",
    email: p.email ?? "",
    address: p.address ?? "",
    short_bio: p.short_bio ?? "",
    visibility_level: p.visibility_level,
    primary_branch_id: p.primary_branch_id ?? "",
  };
}

export function PersonSheet({
  open,
  onClose,
  familyId,
  userId,
  role,
  mode,
  person,
  persons,
  couples,
  childParents,
  branches,
  restrictedBranchIds,
}: PersonSheetProps) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [spouseOpen, setSpouseOpen] = useState(false);
  const [spouseTarget, setSpouseTarget] = useState("");
  const [spouseType, setSpouseType] = useState<CoupleRelationshipType>("married_spouse");
  const [childOpen, setChildOpen] = useState(false);
  const [childFirst, setChildFirst] = useState("");
  const [childLast, setChildLast] = useState("");
  const [parentOpen, setParentOpen] = useState(false);
  const [parentFirst, setParentFirst] = useState("");
  const [parentLast, setParentLast] = useState("");
  const [parentLineage, setParentLineage] = useState<LineageType>("biological");

  const form = useForm<PersonFormValues>({
    resolver: zodResolver(personFormSchema),
    defaultValues: emptyDefaults,
  });

  const branchSelectOptions = useMemo(() => {
    if (role === "owner" || restrictedBranchIds.length === 0) return branches;
    return branches.filter((b) => restrictedBranchIds.includes(b.id));
  }, [branches, restrictedBranchIds, role]);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && person) form.reset(toForm(person));
    if (mode === "create") form.reset(emptyDefaults);
  }, [open, mode, person, form]);

  useEffect(() => {
    if (!open || mode !== "create" || role === "owner") return;
    if (restrictedBranchIds.length === 1) {
      form.setValue("primary_branch_id", restrictedBranchIds[0]!, { shouldDirty: true });
    }
  }, [open, mode, role, restrictedBranchIds, form]);

  const editableFields = mode === "create" ? canAddPerson(role) : canEditTree(role);
  const canSaveForm = mode === "create" ? canAddPerson(role) : canEditTree(role);
  const canMutateRelations = canEditTree(role);

  const saveMutation = useMutation({
    mutationFn: async (values: PersonFormValues) => {
      if (!canSaveForm) throw new Error("No permission to save.");
      const payload = {
        family_id: familyId,
        first_name: values.first_name,
        last_name: values.last_name,
        family_name: values.family_name?.trim() ? values.family_name.trim() : null,
        preferred_name: values.preferred_name || null,
        maiden_name: values.maiden_name || null,
        nickname: values.nickname || null,
        gender: values.gender || null,
        pronouns: values.pronouns || null,
        living_status: values.living_status,
        birth_date: values.birth_date || null,
        death_date: values.death_date || null,
        birth_place: values.birth_place || null,
        death_place: values.death_place || null,
        phone_number: values.phone_number || null,
        email: values.email || null,
        address: values.address || null,
        short_bio: values.short_bio || null,
        visibility_level: values.visibility_level,
        primary_branch_id:
          values.primary_branch_id && values.primary_branch_id.length > 0
            ? values.primary_branch_id
            : null,
        full_name_display: null,
        updated_by: userId,
      };
      if (mode === "create") {
        const { data, error: err } = await supabase
          .from("persons")
          .insert({ ...payload, created_by: userId })
          .select("*")
          .single();
        if (err) throw err;
        if (!data) throw new Error("Insert failed");
        await writeAuditLog({
          familyId,
          actionType: "insert",
          targetType: "person",
          targetId: data.id,
          afterJson: data,
        });
        return data.id as string;
      }
      if (!person) throw new Error("Missing person");
      const before = person;
      const { data, error: err } = await supabase
        .from("persons")
        .update(payload)
        .eq("id", person.id)
        .select("*")
        .single();
      if (err) throw err;
      await writeAuditLog({
        familyId,
        actionType: "update",
        targetType: "person",
        targetId: person.id,
        beforeJson: before,
        afterJson: data,
      });
      return person.id;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!person) throw new Error("No person");
      if (!canDeletePerson(role)) throw new Error("No permission to delete.");
      await writeAuditLog({
        familyId,
        actionType: "delete",
        targetType: "person",
        targetId: person.id,
        beforeJson: person,
      });
      const { error: err } = await supabase.from("persons").delete().eq("id", person.id);
      if (err) throw err;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
      setDeleteOpen(false);
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });

  const spouseMutation = useMutation({
    mutationFn: async () => {
      if (!person || !spouseTarget) throw new Error("Pick a partner.");
      const [p1, p2] = orderedPersonPair(person.id, spouseTarget);
      const { data, error: err } = await supabase
        .from("couple_relationships")
        .insert({
          family_id: familyId,
          person1_id: p1,
          person2_id: p2,
          relationship_type: spouseType,
          status: "active",
        })
        .select("id")
        .single();
      if (err) throw err;
      if (data?.id) {
        await writeAuditLog({
          familyId,
          actionType: "insert",
          targetType: "couple_relationship",
          targetId: data.id,
        });
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
      setSpouseOpen(false);
    },
    onError: (e: Error) => setError(e.message),
  });

  const childMutation = useMutation({
    mutationFn: async () => {
      if (!person) throw new Error("No focus person");
      const activeCouple = couples.find(
        (c) => c.status === "active" && (c.person1_id === person.id || c.person2_id === person.id),
      );
      const otherParent =
        activeCouple?.person1_id === person.id ? activeCouple.person2_id : activeCouple?.person1_id ?? null;
      const { data: child, error: errChild } = await supabase
        .from("persons")
        .insert({
          family_id: familyId,
          first_name: childFirst.trim(),
          last_name: childLast.trim(),
          primary_branch_id: person.primary_branch_id ?? null,
          created_by: userId,
          updated_by: userId,
        })
        .select("*")
        .single();
      if (errChild) throw errChild;
      if (!child) throw new Error("Could not create child");
      const { data: cpr, error: errCpr } = await supabase
        .from("child_parent_relationships")
        .insert({
          family_id: familyId,
          child_id: child.id,
          parent1_id: person.id,
          parent2_id: otherParent,
          parent1_lineage_type: "biological",
          parent2_lineage_type: otherParent ? "biological" : null,
          household_type: otherParent ? "nuclear" : "single_parent",
        })
        .select("id")
        .single();
      if (errCpr) throw errCpr;
      await writeAuditLog({
        familyId,
        actionType: "insert",
        targetType: "person",
        targetId: child.id,
        afterJson: child,
      });
      if (cpr?.id) {
        await writeAuditLog({
          familyId,
          actionType: "insert",
          targetType: "child_parent_relationship",
          targetId: cpr.id,
        });
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
      setChildOpen(false);
      setChildFirst("");
      setChildLast("");
    },
    onError: (e: Error) => setError(e.message),
  });

  const parentMutation = useMutation({
    mutationFn: async () => {
      if (!person) throw new Error("No person");
      const { data: parent, error: errP } = await supabase
        .from("persons")
        .insert({
          family_id: familyId,
          first_name: parentFirst.trim(),
          last_name: parentLast.trim(),
          primary_branch_id: person.primary_branch_id ?? null,
          created_by: userId,
          updated_by: userId,
        })
        .select("*")
        .single();
      if (errP) throw errP;
      if (!parent) throw new Error("Could not create parent");
      const existing = childParents.find((c) => c.child_id === person.id);
      if (!existing) {
        const { data: cpr, error: errC } = await supabase
          .from("child_parent_relationships")
          .insert({
            family_id: familyId,
            child_id: person.id,
            parent1_id: parent.id,
            parent2_id: null,
            parent1_lineage_type: parentLineage,
            parent2_lineage_type: null,
            household_type: "single_parent",
          })
          .select("id")
          .single();
        if (errC) throw errC;
        if (cpr?.id) {
          await writeAuditLog({
            familyId,
            actionType: "insert",
            targetType: "child_parent_relationship",
            targetId: cpr.id,
          });
        }
      } else {
        if (!existing.parent1_id) {
          const { error: errU } = await supabase
            .from("child_parent_relationships")
            .update({
              parent1_id: parent.id,
              parent1_lineage_type: parentLineage,
            })
            .eq("id", existing.id);
          if (errU) throw errU;
        } else if (!existing.parent2_id) {
          const { error: errU } = await supabase
            .from("child_parent_relationships")
            .update({
              parent2_id: parent.id,
              parent2_lineage_type: parentLineage,
            })
            .eq("id", existing.id);
          if (errU) throw errU;
        } else {
          throw new Error("Both parent slots are filled. Remove or merge relationships first.");
        }
      }
      await writeAuditLog({
        familyId,
        actionType: "insert",
        targetType: "person",
        targetId: parent.id,
        afterJson: parent,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
      setParentOpen(false);
      setParentFirst("");
      setParentLast("");
    },
    onError: (e: Error) => setError(e.message),
  });

  const impactPreview = useMemo(() => {
    if (!person) return { couples: 0, children: 0, parents: 0 };
    const c = couples.filter((x) => x.person1_id === person.id || x.person2_id === person.id).length;
    const ch = childParents.filter((x) => x.parent1_id === person.id || x.parent2_id === person.id).length;
    const par = childParents.filter((x) => x.child_id === person.id).length;
    return { couples: c, children: ch, parents: par };
  }, [person, couples, childParents]);

  const spouseOptions = useMemo(() => {
    if (!person) return [];
    return persons.filter((p) => {
      if (p.id === person.id) return false;
      const paired = couples.some(
        (c) =>
          (c.person1_id === person.id && c.person2_id === p.id) ||
          (c.person2_id === person.id && c.person1_id === p.id),
      );
      return !paired;
    });
  }, [person, persons, couples]);

  async function onPickPhoto(file: File) {
    if (!person || !canMutateRelations) return;
    const path = `${familyId}/${person.id}/${crypto.randomUUID()}-${file.name}`;
    const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, {
      upsert: true,
      contentType: file.type,
    });
    if (upErr) {
      setError(upErr.message);
      return;
    }
    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = pub.publicUrl;
    const { error: err } = await supabase.from("persons").update({ profile_photo_url: url }).eq("id", person.id);
    if (err) {
      setError(err.message);
      return;
    }
    await writeAuditLog({
      familyId,
      actionType: "update",
      targetType: "person",
      targetId: person.id,
      afterJson: { profile_photo_url: url },
    });
    await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
  }

  const title = mode === "create" ? "Add person" : person ? displayNameForPerson(person) : "Person";

  return (
    <>
      <BottomSheet
        open={open}
        title={title}
        onClose={onClose}
        footer={
          canSaveForm ? (
            <div className="flex gap-2">
              <Button
                type="button"
                className="flex-1"
                disabled={saveMutation.isPending}
                onClick={() =>
                  void form.handleSubmit((vals) => {
                    setError(null);
                    saveMutation.mutate(vals);
                  })()
                }
              >
                {saveMutation.isPending ? "Saving…" : "Save"}
              </Button>
            </div>
          ) : null
        }
      >
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
        {mode === "edit" && person && canMutateRelations ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => setSpouseOpen(true)}>
              Add partner
            </Button>
            <Button type="button" variant="secondary" onClick={() => setChildOpen(true)}>
              Add child
            </Button>
            <Button type="button" variant="secondary" onClick={() => setParentOpen(true)}>
              Add parent
            </Button>
            {canDeletePerson(role) ? (
              <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
                Delete…
              </Button>
            ) : null}
          </div>
        ) : null}
        {mode === "edit" && person && canMutateRelations ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Profile photo</span>
            <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onPickPhoto(f);
            }} />
          </label>
        ) : null}
        <form className="space-y-3" onSubmit={(e) => e.preventDefault()}>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">First name</span>
            <Input disabled={!editableFields} {...form.register("first_name")} />
            {form.formState.errors.first_name ? (
              <span className="text-xs text-[var(--color-danger)]">{form.formState.errors.first_name.message}</span>
            ) : null}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Last name</span>
            <Input disabled={!editableFields} {...form.register("last_name")} />
            {form.formState.errors.last_name ? (
              <span className="text-xs text-[var(--color-danger)]">{form.formState.errors.last_name.message}</span>
            ) : null}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Family (clan / house)</span>
            <Input
              disabled={!editableFields}
              {...form.register("family_name")}
              placeholder="Separate from last name, e.g. natal house"
            />
            <span className="text-xs text-[var(--color-text-muted)]">
              Optional. Use for the family or lineage name, not the same as legal surname above.
            </span>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Living status</span>
            <Select disabled={!editableFields} {...form.register("living_status")}>
              <option value="living">Living</option>
              <option value="deceased">Deceased</option>
              <option value="unknown">Unknown</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Birth date</span>
            <Input type="date" disabled={!editableFields} {...form.register("birth_date")} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Death date</span>
            <Input type="date" disabled={!editableFields} {...form.register("death_date")} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Phone</span>
            <Input disabled={!editableFields} inputMode="tel" {...form.register("phone_number")} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Email</span>
            <Input disabled={!editableFields} type="email" {...form.register("email")} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Visibility</span>
            <Select disabled={!editableFields} {...form.register("visibility_level")}>
              <option value="family">Family</option>
              <option value="admin_only">Admin only</option>
              <option value="private_creator">Private to creator</option>
              <option value="hidden_living">Hidden for living</option>
            </Select>
          </label>
          {branches.length > 0 ? (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[var(--color-text-muted)]">Family line</span>
              <Select disabled={!editableFields} {...form.register("primary_branch_id")}>
                {restrictedBranchIds.length === 0 || role === "owner" ? (
                  <option value="">Not set</option>
                ) : null}
                {branchSelectOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              {restrictedBranchIds.length > 0 && role !== "owner" ? (
                <span className="text-xs text-[var(--color-text-muted)]">
                  You may only use lines your owner assigned to your account.
                </span>
              ) : null}
            </label>
          ) : null}
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Short bio</span>
            <textarea
              className="min-h-[96px] w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-[16px] text-[var(--color-text)] focus-ring"
              disabled={!editableFields}
              {...form.register("short_bio")}
            />
          </label>
        </form>
      </BottomSheet>

      <Modal open={deleteOpen} title="Delete person?" onClose={() => setDeleteOpen(false)}>
        <div className="space-y-3 text-sm">
          <p>
            This will remove{" "}
            <span className="font-medium">{person ? displayNameForPerson(person) : ""}</span> and
            relationship rows that reference them.
          </p>
          <ul className="list-disc pl-5 text-[var(--color-text-muted)]">
            <li>Partner links: {impactPreview.couples}</li>
            <li>Child links as parent: {impactPreview.children}</li>
            <li>Parent sets as child: {impactPreview.parents}</li>
          </ul>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="flex-1"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={spouseOpen} title="Add partner" onClose={() => setSpouseOpen(false)}>
        <div className="space-y-3 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-[var(--color-text-muted)]">Partner</span>
            <Select value={spouseTarget} onChange={(e) => setSpouseTarget(e.target.value)}>
              <option value="">Select…</option>
              {spouseOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {displayNameForPerson(p)}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[var(--color-text-muted)]">Relationship</span>
            <Select value={spouseType} onChange={(e) => setSpouseType(e.target.value as CoupleRelationshipType)}>
              {COUPLE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
          </label>
          <Button type="button" className="w-full" disabled={spouseMutation.isPending} onClick={() => spouseMutation.mutate()}>
            {spouseMutation.isPending ? "Saving…" : "Create partnership"}
          </Button>
        </div>
      </Modal>

      <Modal open={childOpen} title="Add child" onClose={() => setChildOpen(false)}>
        <div className="space-y-3 text-sm">
          <Input placeholder="First name" value={childFirst} onChange={(e) => setChildFirst(e.target.value)} />
          <Input placeholder="Last name" value={childLast} onChange={(e) => setChildLast(e.target.value)} />
          <Button
            type="button"
            className="w-full"
            disabled={childMutation.isPending || !childFirst.trim() || !childLast.trim()}
            onClick={() => childMutation.mutate()}
          >
            {childMutation.isPending ? "Saving…" : "Add child"}
          </Button>
        </div>
      </Modal>

      <Modal open={parentOpen} title="Add parent" onClose={() => setParentOpen(false)}>
        <div className="space-y-3 text-sm">
          <Input placeholder="First name" value={parentFirst} onChange={(e) => setParentFirst(e.target.value)} />
          <Input placeholder="Last name" value={parentLast} onChange={(e) => setParentLast(e.target.value)} />
          <label className="flex flex-col gap-1">
            <span className="text-[var(--color-text-muted)]">Lineage</span>
            <Select value={parentLineage} onChange={(e) => setParentLineage(e.target.value as LineageType)}>
              {LINEAGE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </label>
          <Button
            type="button"
            className="w-full"
            disabled={parentMutation.isPending || !parentFirst.trim() || !parentLast.trim()}
            onClick={() => parentMutation.mutate()}
          >
            {parentMutation.isPending ? "Saving…" : "Add parent"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
