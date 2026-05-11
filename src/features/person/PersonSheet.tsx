import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import {
  COUPLE_TYPES,
  GENDER_OPTIONS,
  LINEAGE_TYPES,
  type CoupleRelationshipType,
  type LineageType,
} from "@/constants/domain";
import { writeAuditLog } from "@/lib/auditLog";
import { orderedPersonPair } from "@/lib/coupleOrder";
import { displayNameForPerson } from "@/lib/displayName";
import { nextParentSlot, type ParentKind } from "@/lib/parentCprSlot";
import { supabase } from "@/lib/supabaseClient";
import { PersonModalFamilyNameField } from "@/features/person/PersonModalFamilyNameField";
import { PersonModalPersonPick } from "@/features/person/PersonModalPersonPick";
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
  const [parentKind, setParentKind] = useState<ParentKind>("father");
  const [siblingKind, setSiblingKind] = useState<"brother" | "sister">("brother");
  const [siblingOpen, setSiblingOpen] = useState(false);
  const [siblingFirst, setSiblingFirst] = useState("");
  const [siblingLast, setSiblingLast] = useState("");
  const [childPickId, setChildPickId] = useState<string | null>(null);
  const [parentPickId, setParentPickId] = useState<string | null>(null);
  const [siblingPickId, setSiblingPickId] = useState<string | null>(null);
  const [spouseSearch, setSpouseSearch] = useState("");
  const [childFamilyName, setChildFamilyName] = useState("");
  const [parentFamilyName, setParentFamilyName] = useState("");
  const [siblingFamilyName, setSiblingFamilyName] = useState("");

  const familyNameListId = useId();
  const childFamilyNameListId = useId();
  const parentFamilyNameListId = useId();
  const siblingFamilyNameListId = useId();

  const clearChildPick = useCallback(() => setChildPickId(null), []);
  const clearParentPick = useCallback(() => setParentPickId(null), []);
  const clearSiblingPick = useCallback(() => setSiblingPickId(null), []);

  const form = useForm<PersonFormValues>({
    resolver: zodResolver(personFormSchema),
    defaultValues: emptyDefaults,
  });

  const branchSelectOptions = useMemo(() => {
    if (role === "owner" || restrictedBranchIds.length === 0) return branches;
    return branches.filter((b) => restrictedBranchIds.includes(b.id));
  }, [branches, restrictedBranchIds, role]);

  /** Distinct clan/house strings already used in this workspace (for datalist + new free text). */
  const existingFamilyNames = useMemo(() => {
    const s = new Set<string>();
    for (const p of persons) {
      const v = p.family_name?.trim();
      if (v) s.add(v);
    }
    return [...s].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [persons]);

  const myChildParentRow = useMemo(
    () => (person ? childParents.find((c) => c.child_id === person.id) : undefined),
    [person, childParents],
  );
  const canAddSibling = Boolean(myChildParentRow?.parent1_id || myChildParentRow?.parent2_id);

  const childExcludedIds = useMemo(() => (person ? [person.id] : []), [person]);

  const parentExcludedIds = useMemo(() => {
    if (!person) return [];
    const row = childParents.find((c) => c.child_id === person.id);
    const ids = [person.id];
    if (row?.parent1_id) ids.push(row.parent1_id);
    if (row?.parent2_id) ids.push(row.parent2_id);
    return ids;
  }, [person, childParents]);

  const siblingExcludedIds = useMemo(() => (person ? [person.id] : []), [person]);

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
      setSpouseTarget("");
      setSpouseSearch("");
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

      if (childPickId) {
        const existingCpr = childParents.find((c) => c.child_id === childPickId);
        if (existingCpr) {
          throw new Error(
            "That person already has parents set. Open their profile to adjust parents, or pick someone else.",
          );
        }
        const { data: cpr, error: errCpr } = await supabase
          .from("child_parent_relationships")
          .insert({
            family_id: familyId,
            child_id: childPickId,
            parent1_id: person.id,
            parent2_id: otherParent,
            parent1_lineage_type: "biological",
            parent2_lineage_type: otherParent ? "biological" : null,
            household_type: otherParent ? "nuclear" : "single_parent",
          })
          .select("id")
          .single();
        if (errCpr) throw errCpr;
        if (cpr?.id) {
          await writeAuditLog({
            familyId,
            actionType: "insert",
            targetType: "child_parent_relationship",
            targetId: cpr.id,
          });
        }
        return;
      }

      if (!childFirst.trim() || !childLast.trim()) throw new Error("Enter first and last name, or pick someone.");
      const { data: child, error: errChild } = await supabase
        .from("persons")
        .insert({
          family_id: familyId,
          first_name: childFirst.trim(),
          last_name: childLast.trim(),
          family_name: childFamilyName.trim() ? childFamilyName.trim() : null,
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
      setChildPickId(null);
      setChildFamilyName("");
    },
    onError: (e: Error) => setError(e.message),
  });

  const parentMutation = useMutation({
    mutationFn: async () => {
      if (!person) throw new Error("No person");
      const existing = childParents.find((c) => c.child_id === person.id);
      const slot = nextParentSlot(existing, parentKind);
      const parentGender = parentKind === "father" ? ("male" as const) : ("female" as const);

      const bumpHouseholdIfTwoParents = async (cprId: string) => {
        const { data: r } = await supabase
          .from("child_parent_relationships")
          .select("parent1_id, parent2_id")
          .eq("id", cprId)
          .single();
        if (r?.parent1_id && r?.parent2_id) {
          await supabase.from("child_parent_relationships").update({ household_type: "nuclear" }).eq("id", cprId);
        }
      };

      const linkParentId = parentPickId;
      if (linkParentId) {
        if (existing?.parent1_id === linkParentId || existing?.parent2_id === linkParentId) {
          throw new Error("That person is already listed as a parent.");
        }
        if (!existing) {
          const base = { family_id: familyId, child_id: person.id, household_type: "single_parent" as const };
          const ins =
            slot === 1
              ? await supabase
                  .from("child_parent_relationships")
                  .insert({
                    ...base,
                    parent1_id: linkParentId,
                    parent2_id: null,
                    parent1_lineage_type: parentLineage,
                    parent2_lineage_type: null,
                  })
                  .select("id")
                  .single()
              : await supabase
                  .from("child_parent_relationships")
                  .insert({
                    ...base,
                    parent1_id: null,
                    parent2_id: linkParentId,
                    parent1_lineage_type: null,
                    parent2_lineage_type: parentLineage,
                  })
                  .select("id")
                  .single();
          const { data: cpr, error: errC } = ins;
          if (errC) throw errC;
          if (cpr?.id) {
            await writeAuditLog({
              familyId,
              actionType: "insert",
              targetType: "child_parent_relationship",
              targetId: cpr.id,
            });
            await bumpHouseholdIfTwoParents(cpr.id);
          }
          const linkedBefore = persons.find((x) => x.id === linkParentId);
          const { error: errG } = await supabase
            .from("persons")
            .update({ gender: parentGender, updated_by: userId })
            .eq("id", linkParentId);
          if (errG) throw errG;
          await writeAuditLog({
            familyId,
            actionType: "update",
            targetType: "person",
            targetId: linkParentId,
            beforeJson: linkedBefore ? { gender: linkedBefore.gender } : undefined,
            afterJson: { gender: parentGender },
          });
          return;
        }
        const upd =
          slot === 1
            ? { parent1_id: linkParentId, parent1_lineage_type: parentLineage }
            : { parent2_id: linkParentId, parent2_lineage_type: parentLineage };
        const { error: errU } = await supabase.from("child_parent_relationships").update(upd).eq("id", existing.id);
        if (errU) throw errU;
        await bumpHouseholdIfTwoParents(existing.id);
        const linkedBefore2 = persons.find((x) => x.id === linkParentId);
        const { error: errG2 } = await supabase
          .from("persons")
          .update({ gender: parentGender, updated_by: userId })
          .eq("id", linkParentId);
        if (errG2) throw errG2;
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "person",
          targetId: linkParentId,
          beforeJson: linkedBefore2 ? { gender: linkedBefore2.gender } : undefined,
          afterJson: { gender: parentGender },
        });
        return;
      }

      if (!parentFirst.trim() || !parentLast.trim()) throw new Error("Enter first and last name, or pick someone.");
      const { data: parent, error: errP } = await supabase
        .from("persons")
        .insert({
          family_id: familyId,
          first_name: parentFirst.trim(),
          last_name: parentLast.trim(),
          family_name: parentFamilyName.trim() ? parentFamilyName.trim() : null,
          gender: parentGender,
          primary_branch_id: person.primary_branch_id ?? null,
          created_by: userId,
          updated_by: userId,
        })
        .select("*")
        .single();
      if (errP) throw errP;
      if (!parent) throw new Error("Could not create parent");
      if (!existing) {
        const base = { family_id: familyId, child_id: person.id, household_type: "single_parent" as const };
        const ins =
          slot === 1
            ? await supabase
                .from("child_parent_relationships")
                .insert({
                  ...base,
                  parent1_id: parent.id,
                  parent2_id: null,
                  parent1_lineage_type: parentLineage,
                  parent2_lineage_type: null,
                })
                .select("id")
                .single()
            : await supabase
                .from("child_parent_relationships")
                .insert({
                  ...base,
                  parent1_id: null,
                  parent2_id: parent.id,
                  parent1_lineage_type: null,
                  parent2_lineage_type: parentLineage,
                })
                .select("id")
                .single();
        const { data: cpr, error: errC } = ins;
        if (errC) throw errC;
        if (cpr?.id) {
          await writeAuditLog({
            familyId,
            actionType: "insert",
            targetType: "child_parent_relationship",
            targetId: cpr.id,
          });
          await bumpHouseholdIfTwoParents(cpr.id);
        }
      } else {
        const upd =
          slot === 1
            ? { parent1_id: parent.id, parent1_lineage_type: parentLineage }
            : { parent2_id: parent.id, parent2_lineage_type: parentLineage };
        const { error: errU } = await supabase.from("child_parent_relationships").update(upd).eq("id", existing.id);
        if (errU) throw errU;
        await bumpHouseholdIfTwoParents(existing.id);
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
      setParentPickId(null);
      setParentFamilyName("");
    },
    onError: (e: Error) => setError(e.message),
  });

  const siblingMutation = useMutation({
    mutationFn: async () => {
      if (!person) throw new Error("No person");
      const row = childParents.find((c) => c.child_id === person.id);
      const siblingRoleGender = siblingKind === "brother" ? ("male" as const) : ("female" as const);
      if (!row?.parent1_id && !row?.parent2_id) {
        throw new Error("Add at least one parent before adding a brother or sister.");
      }

      if (siblingPickId) {
        const prior = childParents.find((c) => c.child_id === siblingPickId);
        if (prior) {
          const same = prior.parent1_id === row.parent1_id && prior.parent2_id === row.parent2_id;
          if (same) return;
          throw new Error(
            "That person already has different parents recorded. Edit their profile to fix parents first.",
          );
        }
        const { data: cpr, error: errC } = await supabase
          .from("child_parent_relationships")
          .insert({
            family_id: familyId,
            child_id: siblingPickId,
            parent1_id: row.parent1_id,
            parent2_id: row.parent2_id,
            parent1_lineage_type: row.parent1_lineage_type ?? "biological",
            parent2_lineage_type: row.parent2_lineage_type,
            household_type: row.household_type,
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
        const sibBefore = persons.find((x) => x.id === siblingPickId);
        const { error: errG } = await supabase
          .from("persons")
          .update({ gender: siblingRoleGender, updated_by: userId })
          .eq("id", siblingPickId);
        if (errG) throw errG;
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "person",
          targetId: siblingPickId,
          beforeJson: sibBefore ? { gender: sibBefore.gender } : undefined,
          afterJson: { gender: siblingRoleGender },
        });
        return;
      }

      if (!siblingFirst.trim() || !siblingLast.trim()) throw new Error("Enter first and last name, or pick someone.");
      const { data: sib, error: errS } = await supabase
        .from("persons")
        .insert({
          family_id: familyId,
          first_name: siblingFirst.trim(),
          last_name: siblingLast.trim(),
          family_name: siblingFamilyName.trim() ? siblingFamilyName.trim() : null,
          gender: siblingRoleGender,
          primary_branch_id: person.primary_branch_id ?? null,
          created_by: userId,
          updated_by: userId,
        })
        .select("*")
        .single();
      if (errS) throw errS;
      if (!sib) throw new Error("Could not create sibling");

      const { data: cpr, error: errC } = await supabase
        .from("child_parent_relationships")
        .insert({
          family_id: familyId,
          child_id: sib.id,
          parent1_id: row.parent1_id,
          parent2_id: row.parent2_id,
          parent1_lineage_type: row.parent1_lineage_type ?? "biological",
          parent2_lineage_type: row.parent2_lineage_type,
          household_type: row.household_type,
        })
        .select("id")
        .single();
      if (errC) throw errC;

      await writeAuditLog({
        familyId,
        actionType: "insert",
        targetType: "person",
        targetId: sib.id,
        afterJson: sib,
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
      setSiblingOpen(false);
      setSiblingFirst("");
      setSiblingLast("");
      setSiblingPickId(null);
      setSiblingFamilyName("");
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

  const spouseFilteredOptions = useMemo(() => {
    const needle = spouseSearch.trim().toLowerCase();
    const filtered = spouseOptions.filter((p) => {
      if (!needle) return true;
      const display = displayNameForPerson(p).toLowerCase();
      const first = p.first_name.trim().toLowerCase();
      const last = p.last_name.trim().toLowerCase();
      const fl = `${first} ${last}`.trim();
      return display.includes(needle) || first.includes(needle) || last.includes(needle) || fl.includes(needle);
    });
    return filtered.slice(0, 12);
  }, [spouseOptions, spouseSearch]);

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
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setSpouseSearch("");
                setSpouseTarget("");
                setSpouseOpen(true);
              }}
            >
              Add partner
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setChildFamilyName(person.family_name?.trim() ?? "");
                setChildOpen(true);
              }}
            >
              Add child
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setParentKind("father");
                setParentFamilyName(person.family_name?.trim() ?? "");
                setParentOpen(true);
              }}
            >
              Add father
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setParentKind("mother");
                setParentFamilyName(person.family_name?.trim() ?? "");
                setParentOpen(true);
              }}
            >
              Add mother
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!canAddSibling}
              title={
                canAddSibling
                  ? undefined
                  : "Link at least one parent to this profile first. A brother or sister uses the same parents as you unless you change their parent set on their profile."
              }
              onClick={() => {
                setSiblingKind("brother");
                setSiblingFamilyName(person.family_name?.trim() ?? "");
                setSiblingOpen(true);
              }}
            >
              Add brother
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!canAddSibling}
              title={
                canAddSibling
                  ? undefined
                  : "Link at least one parent to this profile first. A brother or sister uses the same parents as you unless you change their parent set on their profile."
              }
              onClick={() => {
                setSiblingKind("sister");
                setSiblingFamilyName(person.family_name?.trim() ?? "");
                setSiblingOpen(true);
              }}
            >
              Add sister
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
              list={familyNameListId}
              autoComplete="off"
              {...form.register("family_name")}
              placeholder="Pick an existing name or type a new one"
            />
            <datalist id={familyNameListId}>
              {existingFamilyNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <span className="text-xs text-[var(--color-text-muted)]">
              Optional. Choose from names already used in this workspace, or enter a new clan / house name. Not the
              same as legal surname above.
            </span>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Gender</span>
            <Select disabled={!editableFields} {...form.register("gender")}>
              <option value="">Not specified</option>
              {GENDER_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g.charAt(0).toUpperCase() + g.slice(1)}
                </option>
              ))}
            </Select>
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

      <Modal
        open={spouseOpen}
        title="Add partner"
        onClose={() => {
          setSpouseOpen(false);
          setSpouseTarget("");
          setSpouseSearch("");
        }}
      >
        <div className="space-y-3 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-[var(--color-text-muted)]">Find person</span>
            <Input
              placeholder="Type a name…"
              value={spouseSearch}
              onChange={(e) => setSpouseSearch(e.target.value)}
              autoComplete="off"
            />
          </label>
          {spouseTarget ? (
            <p className="text-xs text-[var(--color-accent)]">
              Selected:{" "}
              <span className="font-medium">
                {(() => {
                  const sel = persons.find((x) => x.id === spouseTarget);
                  return sel ? displayNameForPerson(sel) : "Unknown";
                })()}
              </span>{" "}
              <button
                type="button"
                className="text-[var(--color-text-muted)] underline"
                onClick={() => setSpouseTarget("")}
              >
                Clear
              </button>
            </p>
          ) : null}
          {spouseFilteredOptions.length > 0 ? (
            <ul
              className="max-h-40 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-0)]"
              role="listbox"
              aria-label="People you can partner with"
            >
              {spouseFilteredOptions.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`focus-ring w-full px-3 py-2 text-left text-sm hover:bg-[var(--color-surface-2)] ${
                      spouseTarget === p.id ? "bg-[var(--color-surface-2)] font-medium" : ""
                    }`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setSpouseTarget(p.id);
                    }}
                  >
                    {displayNameForPerson(p)}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">
              {spouseOptions.length === 0
                ? "No one left to link — add more people or end an existing partnership first."
                : "No names match your search."}
            </p>
          )}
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
          <Button
            type="button"
            className="w-full"
            disabled={spouseMutation.isPending || !spouseTarget}
            onClick={() => spouseMutation.mutate()}
          >
            {spouseMutation.isPending ? "Saving…" : "Create partnership"}
          </Button>
        </div>
      </Modal>

      <Modal
        open={childOpen}
        title="Add child"
        onClose={() => {
          setChildOpen(false);
          setChildFirst("");
          setChildLast("");
          setChildPickId(null);
          setChildFamilyName("");
        }}
      >
        <div className="space-y-3 text-sm">
          <PersonModalPersonPick
            persons={persons}
            excludedIds={childExcludedIds}
            firstName={childFirst}
            lastName={childLast}
            onFirstChange={setChildFirst}
            onLastChange={setChildLast}
            pickedExistingId={childPickId}
            onPickExisting={(p) => {
              setChildFirst(p.first_name);
              setChildLast(p.last_name);
              setChildPickId(p.id);
            }}
            onClearPick={clearChildPick}
          />
          {!childPickId && person ? (
            <PersonModalFamilyNameField
              listId={childFamilyNameListId}
              value={childFamilyName}
              onChange={setChildFamilyName}
              profileDefault={person.family_name ?? ""}
              workspaceNames={existingFamilyNames}
            />
          ) : null}
          <Button
            type="button"
            className="w-full"
            disabled={
              childMutation.isPending ||
              (!childPickId && (!childFirst.trim() || !childLast.trim()))
            }
            onClick={() => childMutation.mutate()}
          >
            {childMutation.isPending ? "Saving…" : childPickId ? "Link child" : "Add child"}
          </Button>
        </div>
      </Modal>

      <Modal
        open={parentOpen}
        title={parentKind === "father" ? "Add father" : "Add mother"}
        onClose={() => {
          setParentOpen(false);
          setParentFirst("");
          setParentLast("");
          setParentPickId(null);
          setParentFamilyName("");
        }}
      >
        <div className="space-y-3 text-sm">
          <PersonModalPersonPick
            persons={persons}
            excludedIds={parentExcludedIds}
            firstName={parentFirst}
            lastName={parentLast}
            onFirstChange={setParentFirst}
            onLastChange={setParentLast}
            pickedExistingId={parentPickId}
            onPickExisting={(p) => {
              setParentFirst(p.first_name);
              setParentLast(p.last_name);
              setParentPickId(p.id);
            }}
            onClearPick={clearParentPick}
          />
          {!parentPickId && person ? (
            <PersonModalFamilyNameField
              listId={parentFamilyNameListId}
              value={parentFamilyName}
              onChange={setParentFamilyName}
              profileDefault={person.family_name ?? ""}
              workspaceNames={existingFamilyNames}
            />
          ) : null}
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
            disabled={
              parentMutation.isPending ||
              (!parentPickId && (!parentFirst.trim() || !parentLast.trim()))
            }
            onClick={() => parentMutation.mutate()}
          >
            {parentMutation.isPending
              ? "Saving…"
              : parentPickId
                ? parentKind === "father"
                  ? "Link father"
                  : "Link mother"
                : parentKind === "father"
                  ? "Add father"
                  : "Add mother"}
          </Button>
        </div>
      </Modal>

      <Modal
        open={siblingOpen}
        title={siblingKind === "brother" ? "Add brother (same parents)" : "Add sister (same parents)"}
        onClose={() => {
          setSiblingOpen(false);
          setSiblingFirst("");
          setSiblingLast("");
          setSiblingPickId(null);
          setSiblingFamilyName("");
        }}
      >
        <div className="space-y-3 text-sm">
          <p className="text-[var(--color-text-muted)]">
            {myChildParentRow?.parent2_id
              ? "Uses the same two parents as this profile. Change parents on their profile if this is a step- or half-relation."
              : "Uses the same recorded parent(s) as this profile (half-sibling until a second parent is added). Adjust on their profile if needed."}
          </p>
          <PersonModalPersonPick
            persons={persons}
            excludedIds={siblingExcludedIds}
            firstName={siblingFirst}
            lastName={siblingLast}
            onFirstChange={setSiblingFirst}
            onLastChange={setSiblingLast}
            pickedExistingId={siblingPickId}
            onPickExisting={(p) => {
              setSiblingFirst(p.first_name);
              setSiblingLast(p.last_name);
              setSiblingPickId(p.id);
            }}
            onClearPick={clearSiblingPick}
          />
          {!siblingPickId && person ? (
            <PersonModalFamilyNameField
              listId={siblingFamilyNameListId}
              value={siblingFamilyName}
              onChange={setSiblingFamilyName}
              profileDefault={person.family_name ?? ""}
              workspaceNames={existingFamilyNames}
            />
          ) : null}
          <Button
            type="button"
            className="w-full"
            disabled={
              siblingMutation.isPending ||
              (!siblingPickId && (!siblingFirst.trim() || !siblingLast.trim()))
            }
            onClick={() => siblingMutation.mutate()}
          >
            {siblingMutation.isPending
              ? "Saving…"
              : siblingPickId
                ? siblingKind === "brother"
                  ? "Link brother"
                  : "Link sister"
                : siblingKind === "brother"
                  ? "Add brother"
                  : "Add sister"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
