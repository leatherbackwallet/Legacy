-- Family admins may insert/update/delete couple and child-parent rows like the owner (tree links only).
-- Owner remains sole superadmin for invites, family_members role changes, person delete grants, etc.

begin;

create or replace function public.is_family_admin(p_family uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.family_members fm
    where fm.family_id = p_family
      and fm.user_id = auth.uid()
      and fm.role = 'family_admin'::public.family_role
  );
$$;

create or replace function public.user_can_write_couple_row(p_family uuid, p1 uuid, p2 uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_family_owner(p_family)
    or public.is_family_admin(p_family)
    or (
      public.person_has_active_edit_grant(p_family, p1)
      and public.person_has_active_edit_grant(p_family, p2)
    );
$$;

create or replace function public.user_can_write_cpr_row(
  p_family uuid,
  p_child uuid,
  p_parent1 uuid,
  p_parent2 uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_family_owner(p_family)
    or public.is_family_admin(p_family)
    or (
      public.person_has_active_edit_grant(p_family, p_child)
      and (p_parent1 is null or public.person_has_active_edit_grant(p_family, p_parent1))
      and (p_parent2 is null or public.person_has_active_edit_grant(p_family, p_parent2))
    );
$$;

drop policy if exists couple_delete on public.couple_relationships;
create policy couple_delete on public.couple_relationships
for delete using (
  public.is_family_owner(family_id)
  or public.is_family_admin(family_id)
);

drop policy if exists cpr_delete on public.child_parent_relationships;
create policy cpr_delete on public.child_parent_relationships
for delete using (
  public.is_family_owner(family_id)
  or public.is_family_admin(family_id)
);

commit;
