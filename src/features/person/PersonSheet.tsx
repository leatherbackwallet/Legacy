import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SidePanel } from "@/components/ui/SidePanel";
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
import { personContextPatchForLink } from "@/lib/relationshipPersonContext";
import { supabase } from "@/lib/supabaseClient";
import { PersonLifeTimeline } from "@/features/person/PersonLifeTimeline";
import { PersonLinkedRelationsPanel } from "@/features/person/PersonLinkedRelationsPanel";
import { PersonPhotosSection } from "@/features/person/PersonPhotosSection";
import { PersonModalFamilyNameField } from "@/features/person/PersonModalFamilyNameField";
import { PersonModalPersonPick } from "@/features/person/PersonModalPersonPick";
import { personFormSchema, type PersonFormValues } from "@/features/person/personSchema";
import type { ChildParentRow, CoupleRow, FamilyBranchRow, PersonRow } from "@/types/database";
import { usePersonEditAccess } from "@/hooks/usePersonEditAccess";
import { canAddPerson, canEditTree, canManageFamilyRelations } from "@/utils/role";
import type { FamilyRole } from "@/hooks/useFamilyWorkspace";

/** Split typed full name: last word → legal last name, everything before → first name(s). */
function splitLooseFullName(raw: string): { first: string; last: string } {
  const t = raw.trim().replace(/\s+/g, " ");
  if (!t) return { first: "", last: "" };
  const idx = t.lastIndexOf(" ");
  if (idx === -1) return { first: t, last: "" };
  return { first: t.slice(0, idx).trim(), last: t.slice(idx + 1).trim() };
}

type PersonSheetProps = {
  open: boolean;
  onClose: () => void;
  /** After a successful delete, clear tree selection (edit sheet closes via store when selection is cleared). */
  onPersonDeleted?: () => void;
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
  onPersonDeleted,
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
  const [spouseCreatingNew, setSpouseCreatingNew] = useState(false);
  const [spouseNewFirst, setSpouseNewFirst] = useState("");
  const [spouseNewLast, setSpouseNewLast] = useState("");
  const [childFamilyName, setChildFamilyName] = useState("");
  const [parentFamilyName, setParentFamilyName] = useState("");
  const [siblingFamilyName, setSiblingFamilyName] = useState("");
  const [accessReqEdit, setAccessReqEdit] = useState(true);
  const [accessReqDelete, setAccessReqDelete] = useState(false);
  const [accessReqMessage, setAccessReqMessage] = useState("");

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

  const existingRelationCalloutClass =
    "rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-2.5 text-xs";

  const activePartnersDetail = useMemo(() => {
    if (!person) return [];
    return couples
      .filter((c) => c.status === "active" && (c.person1_id === person.id || c.person2_id === person.id))
      .map((c) => {
        const otherId = c.person1_id === person.id ? c.person2_id : c.person1_id;
        const partner = persons.find((p) => p.id === otherId) ?? null;
        return { couple: c, partner };
      });
  }, [person, couples, persons]);

  const childrenLinkedToPerson = useMemo(() => {
    if (!person) return [];
    const rows = childParents.filter((c) => c.parent1_id === person.id || c.parent2_id === person.id);
    const out: PersonRow[] = [];
    const seen = new Set<string>();
    for (const r of rows) {
      const ch = persons.find((p) => p.id === r.child_id);
      if (ch && !seen.has(ch.id)) {
        seen.add(ch.id);
        out.push(ch);
      }
    }
    return out.sort((a, b) => displayNameForPerson(a).localeCompare(displayNameForPerson(b), undefined, { sensitivity: "base" }));
  }, [person, childParents, persons]);

  const parentSlotsDisplay = useMemo(() => {
    if (!myChildParentRow) return { slot1: null as PersonRow | null, slot2: null as PersonRow | null };
    const slot1 = myChildParentRow.parent1_id
      ? (persons.find((p) => p.id === myChildParentRow.parent1_id) ?? null)
      : null;
    const slot2 = myChildParentRow.parent2_id
      ? (persons.find((p) => p.id === myChildParentRow.parent2_id) ?? null)
      : null;
    return { slot1, slot2 };
  }, [myChildParentRow, persons]);

  const canAddParentInModal = useMemo(() => {
    try {
      nextParentSlot(myChildParentRow, parentKind);
      return true;
    } catch {
      return false;
    }
  }, [myChildParentRow, parentKind]);

  const siblingPersonsSameParents = useMemo(() => {
    if (!person || !myChildParentRow) return [];
    const a = myChildParentRow.parent1_id;
    const b = myChildParentRow.parent2_id;
    return childParents
      .filter((c) => c.child_id !== person.id && c.parent1_id === a && c.parent2_id === b)
      .map((c) => persons.find((p) => p.id === c.child_id))
      .filter((p): p is PersonRow => Boolean(p))
      .sort((a, b) => displayNameForPerson(a).localeCompare(displayNameForPerson(b), undefined, { sensitivity: "base" }));
  }, [person, myChildParentRow, childParents, persons]);

  const pickedChildAlreadyHasParents = useMemo(
    () => Boolean(childPickId && childParents.some((c) => c.child_id === childPickId)),
    [childPickId, childParents],
  );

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

  const isOwner = role === "owner";
  const personIdForAccess = open && mode === "edit" && person?.id ? person.id : undefined;
  const editAccess = usePersonEditAccess({
    familyId,
    userId,
    personId: personIdForAccess,
    role,
    enabled: open && mode === "edit",
  });
  const accessGrantsResolved =
    isOwner || mode !== "edit" || !person || !open ? true : !editAccess.isLoading;
  const canSaveForm =
    mode === "create"
      ? canAddPerson(role)
      : !accessGrantsResolved
        ? false
        : isOwner || Boolean(editAccess.activeGrant?.can_edit);
  const editableFields = canSaveForm;
  const canMutateRelations =
    mode === "create"
      ? canEditTree(role)
      : !accessGrantsResolved
        ? false
        : isOwner || Boolean(editAccess.activeGrant?.can_edit);
  const canDeleteThisPerson =
    mode === "edit" && person && accessGrantsResolved && (isOwner || Boolean(editAccess.activeGrant?.can_delete));

  const submitAccessRequestMutation = useMutation({
    mutationFn: async () => {
      if (!person || isOwner) throw new Error("Cannot request.");
      if (!accessReqEdit && !accessReqDelete) throw new Error("Choose edit and/or delete access.");
      const msg = accessReqMessage.trim();
      const { error } = await supabase.from("person_edit_access_requests").insert({
        family_id: familyId,
        person_id: person.id,
        requester_id: userId,
        request_edit: accessReqEdit,
        request_delete: accessReqDelete,
        message: msg.length > 0 ? msg : null,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["person_edit_access_requests"] });
      await qc.invalidateQueries({ queryKey: ["person_edit_grants"] });
      setAccessReqMessage("");
    },
    onError: (e: Error) => setError(e.message),
  });

  const cancelAccessRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase.rpc("cancel_person_edit_request", { p_request_id: requestId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["person_edit_access_requests"] });
    },
    onError: (e: Error) => setError(e.message),
  });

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
      if (!canDeleteThisPerson) throw new Error("No permission to delete.");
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
      onPersonDeleted?.();
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });

  const spouseMutation = useMutation({
    mutationFn: async () => {
      if (!person) throw new Error("No person.");
      let partnerId = spouseTarget;
      let partnerRow: PersonRow | null = null;

      if (spouseCreatingNew) {
        const fn = spouseNewFirst.trim();
        const ln = spouseNewLast.trim();
        if (!fn) throw new Error("Enter the new partner’s first name.");
        const partnerClan = person.family_name?.trim() || null;
        const { data: newP, error: errIns } = await supabase
          .from("persons")
          .insert({
            family_id: familyId,
            first_name: fn,
            last_name: ln,
            family_name: partnerClan,
            primary_branch_id: person.primary_branch_id ?? null,
            created_by: userId,
            updated_by: userId,
          })
          .select("*")
          .single();
        if (errIns) throw errIns;
        if (!newP) throw new Error("Could not create partner profile.");
        partnerId = newP.id;
        partnerRow = newP;
        await writeAuditLog({
          familyId,
          actionType: "insert",
          targetType: "person",
          targetId: newP.id,
          afterJson: newP,
        });
      } else {
        if (!partnerId) throw new Error("Pick a partner or add a new person.");
        partnerRow = persons.find((x) => x.id === partnerId) ?? null;
      }

      const [p1, p2] = orderedPersonPair(person.id, partnerId);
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
      if (partnerRow) {
        const ctxPatch = personContextPatchForLink({
          target: partnerRow,
          focus: person,
        });
        if (ctxPatch) {
          const beforeCtx = {
            primary_branch_id: partnerRow.primary_branch_id,
            family_name: partnerRow.family_name,
          };
          const { error: errCtx } = await supabase
            .from("persons")
            .update({ ...ctxPatch, updated_by: userId })
            .eq("id", partnerId);
          if (errCtx) throw errCtx;
          await writeAuditLog({
            familyId,
            actionType: "update",
            targetType: "person",
            targetId: partnerId,
            beforeJson: beforeCtx,
            afterJson: ctxPatch,
          });
        }
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
      setSpouseOpen(false);
      setSpouseTarget("");
      setSpouseSearch("");
      setSpouseCreatingNew(false);
      setSpouseNewFirst("");
      setSpouseNewLast("");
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
        const linkedChild = persons.find((x) => x.id === childPickId);
        if (linkedChild) {
          const ctxPatch = personContextPatchForLink({
            target: linkedChild,
            focus: person,
            preferredFamilyName: childFamilyName,
          });
          if (ctxPatch) {
            const beforeCtx = {
              primary_branch_id: linkedChild.primary_branch_id,
              family_name: linkedChild.family_name,
            };
            const { error: errCtx } = await supabase
              .from("persons")
              .update({ ...ctxPatch, updated_by: userId })
              .eq("id", childPickId);
            if (errCtx) throw errCtx;
            await writeAuditLog({
              familyId,
              actionType: "update",
              targetType: "person",
              targetId: childPickId,
              beforeJson: beforeCtx,
              afterJson: ctxPatch,
            });
          }
        }
        return;
      }

      if (!childFirst.trim() || !childLast.trim()) throw new Error("Enter first and last name, or pick someone.");
      const childClan =
        childFamilyName.trim() || person.family_name?.trim() || null;
      const { data: child, error: errChild } = await supabase
        .from("persons")
        .insert({
          family_id: familyId,
          first_name: childFirst.trim(),
          last_name: childLast.trim(),
          family_name: childClan,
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
          const ctxPatch =
            linkedBefore &&
            personContextPatchForLink({
              target: linkedBefore,
              focus: person,
              preferredFamilyName: parentFamilyName,
            });
          const rowUpdate = {
            gender: parentGender,
            updated_by: userId,
            ...(ctxPatch ?? {}),
          };
          const { error: errG } = await supabase.from("persons").update(rowUpdate).eq("id", linkParentId);
          if (errG) throw errG;
          await writeAuditLog({
            familyId,
            actionType: "update",
            targetType: "person",
            targetId: linkParentId,
            beforeJson: linkedBefore
              ? {
                  gender: linkedBefore.gender,
                  primary_branch_id: linkedBefore.primary_branch_id,
                  family_name: linkedBefore.family_name,
                }
              : undefined,
            afterJson: { gender: parentGender, ...(ctxPatch ?? {}) },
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
        const ctxPatch2 =
          linkedBefore2 &&
          personContextPatchForLink({
            target: linkedBefore2,
            focus: person,
            preferredFamilyName: parentFamilyName,
          });
        const rowUpdate2 = {
          gender: parentGender,
          updated_by: userId,
          ...(ctxPatch2 ?? {}),
        };
        const { error: errG2 } = await supabase.from("persons").update(rowUpdate2).eq("id", linkParentId);
        if (errG2) throw errG2;
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "person",
          targetId: linkParentId,
          beforeJson: linkedBefore2
            ? {
                gender: linkedBefore2.gender,
                primary_branch_id: linkedBefore2.primary_branch_id,
                family_name: linkedBefore2.family_name,
              }
            : undefined,
          afterJson: { gender: parentGender, ...(ctxPatch2 ?? {}) },
        });
        return;
      }

      if (!parentFirst.trim() || !parentLast.trim()) throw new Error("Enter first and last name, or pick someone.");
      const parentClan =
        parentFamilyName.trim() || person.family_name?.trim() || null;
      const { data: parent, error: errP } = await supabase
        .from("persons")
        .insert({
          family_id: familyId,
          first_name: parentFirst.trim(),
          last_name: parentLast.trim(),
          family_name: parentClan,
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
        const ctxPatch =
          sibBefore &&
          personContextPatchForLink({
            target: sibBefore,
            focus: person,
            preferredFamilyName: siblingFamilyName,
          });
        const rowUpdate = {
          gender: siblingRoleGender,
          updated_by: userId,
          ...(ctxPatch ?? {}),
        };
        const { error: errG } = await supabase.from("persons").update(rowUpdate).eq("id", siblingPickId);
        if (errG) throw errG;
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "person",
          targetId: siblingPickId,
          beforeJson: sibBefore
            ? {
                gender: sibBefore.gender,
                primary_branch_id: sibBefore.primary_branch_id,
                family_name: sibBefore.family_name,
              }
            : undefined,
          afterJson: { gender: siblingRoleGender, ...(ctxPatch ?? {}) },
        });
        return;
      }

      if (!siblingFirst.trim() || !siblingLast.trim()) throw new Error("Enter first and last name, or pick someone.");
      const siblingClan =
        siblingFamilyName.trim() || person.family_name?.trim() || null;
      const { data: sib, error: errS } = await supabase
        .from("persons")
        .insert({
          family_id: familyId,
          first_name: siblingFirst.trim(),
          last_name: siblingLast.trim(),
          family_name: siblingClan,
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

  const title = mode === "create" ? "Add person" : person ? displayNameForPerson(person) : "Person";

  return (
    <>
      <SidePanel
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
        {mode === "edit" && person && !isOwner && accessGrantsResolved && !editAccess.activeGrant?.can_edit ? (
          <div className="mb-3 space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3 text-sm">
            {editAccess.pendingRequest ? (
              <>
                <p className="text-[var(--color-text)]">
                  Your request to change this profile is pending. The workspace owner is notified under Activity.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  className="!min-h-8 text-xs"
                  disabled={cancelAccessRequestMutation.isPending}
                  onClick={() => {
                    setError(null);
                    cancelAccessRequestMutation.mutate(editAccess.pendingRequest!.id);
                  }}
                >
                  {cancelAccessRequestMutation.isPending ? "Cancelling…" : "Withdraw request"}
                </Button>
              </>
            ) : (
              <>
                <p className="font-medium text-[var(--color-text)]">Request access</p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  The workspace owner can grant edit and/or delete for this person only. Optional message below is sent
                  with your request.
                </p>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={accessReqEdit}
                    onChange={(e) => setAccessReqEdit(e.target.checked)}
                  />
                  Edit this profile (fields, relationships, photos)
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={accessReqDelete}
                    onChange={(e) => setAccessReqDelete(e.target.checked)}
                  />
                  Delete this person
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--color-text-muted)]">Message (optional)</span>
                  <textarea
                    className="min-h-[4.5rem] rounded-md border border-[var(--color-border)] bg-[var(--color-surface-0)] p-2 text-[var(--color-text)]"
                    value={accessReqMessage}
                    onChange={(e) => setAccessReqMessage(e.target.value)}
                    maxLength={500}
                  />
                </label>
                <Button
                  type="button"
                  variant="primary"
                  className="!min-h-8 text-xs"
                  disabled={
                    submitAccessRequestMutation.isPending || (!accessReqEdit && !accessReqDelete)
                  }
                  onClick={() => {
                    setError(null);
                    submitAccessRequestMutation.mutate();
                  }}
                >
                  {submitAccessRequestMutation.isPending ? "Sending…" : "Send request"}
                </Button>
              </>
            )}
          </div>
        ) : null}
        {mode === "edit" && person && canMutateRelations ? (
          <div className="touch-manipulation flex flex-wrap gap-2 [&_button]:h-10 [&_button]:!min-h-10 [&_button]:!min-w-0 [&_button]:shrink-0 [&_button]:rounded-xl [&_button]:px-3 [&_button]:py-0 [&_button]:text-xs [&_button]:font-medium sm:[&_button]:h-7 sm:[&_button]:!min-h-0 sm:[&_button]:rounded-md sm:[&_button]:px-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setError(null);
                spouseMutation.reset();
                setSpouseSearch("");
                setSpouseTarget("");
                setSpouseCreatingNew(false);
                setSpouseNewFirst("");
                setSpouseNewLast("");
                setSpouseOpen(true);
              }}
            >
              Add partner
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setError(null);
                childMutation.reset();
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
                setError(null);
                parentMutation.reset();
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
                setError(null);
                parentMutation.reset();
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
                setError(null);
                siblingMutation.reset();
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
                setError(null);
                siblingMutation.reset();
                setSiblingKind("sister");
                setSiblingFamilyName(person.family_name?.trim() ?? "");
                setSiblingOpen(true);
              }}
            >
              Add sister
            </Button>
            {canDeleteThisPerson ? (
              <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
                Delete…
              </Button>
            ) : null}
          </div>
        ) : null}
        {mode === "edit" && person ? (
          <PersonLifeTimeline person={person} persons={persons} couples={couples} childParents={childParents} />
        ) : null}
        {mode === "edit" && person ? (
          <PersonLinkedRelationsPanel
            familyId={familyId}
            person={person}
            persons={persons}
            couples={couples}
            childParents={childParents}
            canEditOrRemoveRelations={canManageFamilyRelations(role)}
            onError={(msg) => setError(msg)}
          />
        ) : null}
        <PersonPhotosSection
          mode={mode}
          person={person}
          familyId={familyId}
          userId={userId}
          canMutate={Boolean(mode === "edit" && person && canMutateRelations)}
          canRemoveGallery={Boolean(mode === "edit" && person && canDeleteThisPerson)}
          onError={(msg) => setError(msg)}
        />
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
      </SidePanel>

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
          setSpouseCreatingNew(false);
          setSpouseNewFirst("");
          setSpouseNewLast("");
          spouseMutation.reset();
        }}
      >
        <div className="space-y-3 text-sm">
          {activePartnersDetail.length > 0 ? (
            <div className={existingRelationCalloutClass}>
              <p className="font-medium text-[var(--color-text)]">Partner link(s) on this profile</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5 text-[var(--color-text-muted)]">
                {activePartnersDetail.map(({ couple, partner }) => (
                  <li key={couple.id}>
                    <span className="text-[var(--color-text)]">
                      {couple.relationship_type.replaceAll("_", " ")}
                    </span>
                    {partner ? `: ${displayNameForPerson(partner)}` : ""}
                  </li>
                ))}
              </ul>
              {spouseOptions.length > 0 ? (
                <p className="mt-2 text-[var(--color-text-muted)]">
                  You can record another partner below if your tree keeps multiple active partner links.
                </p>
              ) : (
                <p className="mt-2 text-[var(--color-text-muted)]">
                  No other people are available to link here yet. Add more people to the workspace, or adjust an
                  existing partnership from the relevant profile.
                </p>
              )}
            </div>
          ) : null}
          {spouseMutation.isError ? (
            <p className="text-xs text-[var(--color-danger)]" role="alert">
              {(spouseMutation.error as Error).message}
            </p>
          ) : null}
          <label className="flex flex-col gap-1">
            <span className="text-[var(--color-text-muted)]">Find person</span>
            <Input
              placeholder="Type a name…"
              value={spouseSearch}
              onChange={(e) => setSpouseSearch(e.target.value)}
              autoComplete="off"
            />
          </label>
          {spouseSearch.trim() && !spouseTarget && !spouseCreatingNew ? (
            <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-0)] p-3">
              <p className="text-xs text-[var(--color-text-muted)]">
                No match, or choose someone not listed yet — create a new workspace profile from what you typed.
              </p>
              <Button
                type="button"
                variant="secondary"
                className="mt-2 w-full"
                onClick={() => {
                  const { first, last } = splitLooseFullName(spouseSearch);
                  setSpouseNewFirst(first);
                  setSpouseNewLast(last);
                  setSpouseCreatingNew(true);
                  setSpouseTarget("");
                }}
              >
                {`Use "${spouseSearch.trim()}" as a new person…`}
              </Button>
            </div>
          ) : null}
          {spouseCreatingNew ? (
            <div className="space-y-2 rounded-xl border border-[var(--color-accent)]/35 bg-[var(--color-surface-0)] p-3">
              <p className="text-xs font-medium text-[var(--color-text)]">New partner profile</p>
              <label className="flex flex-col gap-1">
                <span className="text-[var(--color-text-muted)]">First name</span>
                <Input value={spouseNewFirst} onChange={(e) => setSpouseNewFirst(e.target.value)} autoComplete="off" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[var(--color-text-muted)]">Last name</span>
                <Input value={spouseNewLast} onChange={(e) => setSpouseNewLast(e.target.value)} autoComplete="off" />
              </label>
              <button
                type="button"
                className="text-xs text-[var(--color-text-muted)] underline"
                onClick={() => {
                  setSpouseCreatingNew(false);
                  setSpouseNewFirst("");
                  setSpouseNewLast("");
                }}
              >
                Pick someone from the list instead
              </button>
            </div>
          ) : null}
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
                      setSpouseCreatingNew(false);
                      setSpouseNewFirst("");
                      setSpouseNewLast("");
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
                ? "No existing people left to link — use “new person” above, or add more profiles to the workspace."
                : spouseSearch.trim()
                  ? "No names match this search — use the dashed box above to create someone new."
                  : "Type to filter, or create a new person from a full name."}
            </p>
          )}
          <label className="flex flex-col gap-1">
            <span className="text-[var(--color-text-muted)]">Relationship</span>
            <Select
              value={spouseType}
              disabled={!spouseTarget && !spouseCreatingNew}
              onChange={(e) => setSpouseType(e.target.value as CoupleRelationshipType)}
            >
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
            disabled={
              spouseMutation.isPending ||
              !(spouseTarget || (spouseCreatingNew && spouseNewFirst.trim()))
            }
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
          childMutation.reset();
        }}
      >
        <div className="space-y-3 text-sm">
          {childrenLinkedToPerson.length > 0 ? (
            <div className={existingRelationCalloutClass}>
              <p className="font-medium text-[var(--color-text)]">Children already linked from this profile</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5 text-[var(--color-text-muted)]">
                {childrenLinkedToPerson.map((ch) => (
                  <li key={ch.id}>
                    <span className="text-[var(--color-text)]">{displayNameForPerson(ch)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[var(--color-text-muted)]">
                Add another child below (new person or link someone who does not already have parents set).
              </p>
            </div>
          ) : null}
          {childMutation.isError ? (
            <p className="text-xs text-[var(--color-danger)]" role="alert">
              {(childMutation.error as Error).message}
            </p>
          ) : null}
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
          {pickedChildAlreadyHasParents ? (
            <p className="text-xs text-[var(--color-danger)]" role="alert">
              This person already has parents in the tree. Open their profile to change parents, or pick someone else
              to link as your child.
            </p>
          ) : null}
          <Button
            type="button"
            className="w-full"
            disabled={
              childMutation.isPending ||
              pickedChildAlreadyHasParents ||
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
          parentMutation.reset();
        }}
      >
        <div className="space-y-3 text-sm">
          {(parentSlotsDisplay.slot1 || parentSlotsDisplay.slot2) && (
            <div className={existingRelationCalloutClass}>
              <p className="font-medium text-[var(--color-text)]">Parents already on this profile</p>
              <ul className="mt-1 space-y-0.5 text-[var(--color-text-muted)]">
                <li>
                  <span className="text-[var(--color-text)]">Parent slot 1:</span>{" "}
                  {parentSlotsDisplay.slot1
                    ? displayNameForPerson(parentSlotsDisplay.slot1)
                    : "— not set —"}
                </li>
                <li>
                  <span className="text-[var(--color-text)]">Parent slot 2:</span>{" "}
                  {parentSlotsDisplay.slot2
                    ? displayNameForPerson(parentSlotsDisplay.slot2)
                    : "— not set —"}
                </li>
              </ul>
              {!canAddParentInModal ? (
                <p className="mt-2 text-[var(--color-danger)]">
                  Both parent slots are filled. Remove or change a parent on this profile before adding another here.
                </p>
              ) : (
                <p className="mt-2 text-[var(--color-text-muted)]">
                  {parentKind === "father" ? "Father" : "Mother"} will fill the next open slot. Type a name or pick an
                  existing person below.
                </p>
              )}
            </div>
          )}
          {parentMutation.isError ? (
            <p className="text-xs text-[var(--color-danger)]" role="alert">
              {(parentMutation.error as Error).message}
            </p>
          ) : null}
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
            disabled={!canAddParentInModal}
          />
          {!parentPickId && person && canAddParentInModal ? (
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
            <Select
              value={parentLineage}
              disabled={!canAddParentInModal}
              onChange={(e) => setParentLineage(e.target.value as LineageType)}
            >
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
              !canAddParentInModal ||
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
          siblingMutation.reset();
        }}
      >
        <div className="space-y-3 text-sm">
          {siblingPersonsSameParents.length > 0 ? (
            <div className={existingRelationCalloutClass}>
              <p className="font-medium text-[var(--color-text)]">Sibling(s) already sharing these parents</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5 text-[var(--color-text-muted)]">
                {siblingPersonsSameParents.map((s) => (
                  <li key={s.id}>
                    <span className="text-[var(--color-text)]">{displayNameForPerson(s)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[var(--color-text-muted)]">Add another sibling below.</p>
            </div>
          ) : null}
          {siblingMutation.isError ? (
            <p className="text-xs text-[var(--color-danger)]" role="alert">
              {(siblingMutation.error as Error).message}
            </p>
          ) : null}
          <p className="text-xs text-[var(--color-text-muted)]">
            {myChildParentRow?.parent2_id
              ? "Same two parents as this profile. Change parents on their profile if this is a step- or half-relation."
              : "Same parent record as this profile until a second parent is added."}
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
              siblingMutation.isPending || (!siblingPickId && (!siblingFirst.trim() || !siblingLast.trim()))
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
