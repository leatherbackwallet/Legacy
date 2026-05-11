-- 1) Separate "family" (clan / house name) from legal last_name on persons.
-- 2) Couple + child-parent inserts/updates must respect branch rules (same as persons).
-- Requires 20250511000003_family_branches.sql (person_branch_allowed).

begin;

do $guard$
begin
  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'persons'
  ) then
    raise exception
      'Missing table public.persons. Run 20250511000000_init.sql first (full file), then run migrations 01–03 before this file.';
  end if;
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'person_branch_allowed'
  ) then
    raise exception
      'Missing function public.person_branch_allowed. Run 20250511000003_family_branches.sql before this file.';
  end if;
end
$guard$;

alter table public.persons
  add column if not exists family_name text;

comment on column public.persons.family_name is 'Clan or house name — distinct from last_name and from primary_branch line tag.';

create or replace function public.couple_endpoints_branch_allowed(p_family uuid, p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.person_branch_allowed(
      p_family,
      (select p.primary_branch_id from public.persons p where p.id = p_a and p.family_id = p_family)
    )
    and public.person_branch_allowed(
      p_family,
      (select p.primary_branch_id from public.persons p where p.id = p_b and p.family_id = p_family)
    );
$$;

create or replace function public.cpr_endpoints_branch_allowed(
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
  select
    public.person_branch_allowed(
      p_family,
      (select p.primary_branch_id from public.persons p where p.id = p_child and p.family_id = p_family)
    )
    and (
      p_parent1 is null
      or public.person_branch_allowed(
        p_family,
        (select p.primary_branch_id from public.persons p where p.id = p_parent1 and p.family_id = p_family)
      )
    )
    and (
      p_parent2 is null
      or public.person_branch_allowed(
        p_family,
        (select p.primary_branch_id from public.persons p where p.id = p_parent2 and p.family_id = p_family)
      )
    );
$$;

drop policy if exists couple_insert on public.couple_relationships;
drop policy if exists couple_update on public.couple_relationships;

create policy couple_insert on public.couple_relationships
for insert with check (
  public.is_family_owner(family_id)
  or (
    public.has_family_role(family_id, 'editor')
    and public.couple_endpoints_branch_allowed(family_id, person1_id, person2_id)
  )
);

create policy couple_update on public.couple_relationships
for update using (
  public.is_family_owner(family_id)
  or (
    public.has_family_role(family_id, 'editor')
    and public.couple_endpoints_branch_allowed(family_id, person1_id, person2_id)
  )
)
with check (
  public.is_family_owner(family_id)
  or (
    public.has_family_role(family_id, 'editor')
    and public.couple_endpoints_branch_allowed(family_id, person1_id, person2_id)
  )
);

drop policy if exists cpr_insert on public.child_parent_relationships;
drop policy if exists cpr_update on public.child_parent_relationships;

create policy cpr_insert on public.child_parent_relationships
for insert with check (
  public.is_family_owner(family_id)
  or (
    public.has_family_role(family_id, 'editor')
    and public.cpr_endpoints_branch_allowed(family_id, child_id, parent1_id, parent2_id)
  )
);

create policy cpr_update on public.child_parent_relationships
for update using (
  public.is_family_owner(family_id)
  or (
    public.has_family_role(family_id, 'editor')
    and public.cpr_endpoints_branch_allowed(family_id, child_id, parent1_id, parent2_id)
  )
)
with check (
  public.is_family_owner(family_id)
  or (
    public.has_family_role(family_id, 'editor')
    and public.cpr_endpoints_branch_allowed(family_id, child_id, parent1_id, parent2_id)
  )
);

commit;
