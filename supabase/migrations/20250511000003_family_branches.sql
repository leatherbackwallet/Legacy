-- Single-workspace named lineages ("branches") + optional branch-scoped editors.
-- Run after 20250511000000_init.sql (and recommended after 00001–00002).

begin;

do $guard$
begin
  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'persons'
  ) then
    raise exception
      'Missing table public.persons. Run 20250511000000_init.sql first (full file), then run this migration again.';
  end if;
end
$guard$;

-- region tables
create table public.family_branches (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists family_branches_family_name_lower
  on public.family_branches (family_id, lower(trim(both from name)));

create table public.family_branch_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  branch_id uuid not null references public.family_branches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (branch_id, user_id)
);

create index family_branches_family_idx on public.family_branches (family_id);
create index family_branch_members_family_idx on public.family_branch_members (family_id);
create index family_branch_members_user_idx on public.family_branch_members (user_id);

alter table public.persons
  add column primary_branch_id uuid references public.family_branches (id) on delete set null;
-- endregion

-- region integrity triggers
create or replace function public.enforce_branch_member_family()
returns trigger
language plpgsql
as $$
declare
  bf uuid;
begin
  select b.family_id into bf from public.family_branches b where b.id = new.branch_id;
  if bf is null or bf <> new.family_id then
    raise exception 'branch_member_family_mismatch';
  end if;
  return new;
end;
$$;

create trigger family_branch_members_family_chk
before insert or update on public.family_branch_members
for each row execute function public.enforce_branch_member_family();

create or replace function public.enforce_person_branch_family()
returns trigger
language plpgsql
as $$
begin
  if new.primary_branch_id is null then
    return new;
  end if;
  if not exists (
    select 1 from public.family_branches b
    where b.id = new.primary_branch_id and b.family_id = new.family_id
  ) then
    raise exception 'person_branch_wrong_family';
  end if;
  return new;
end;
$$;

create trigger persons_branch_family_chk
before insert or update on public.persons
for each row execute function public.enforce_person_branch_family();
-- endregion

-- region backfill + bootstrap RPC
insert into public.family_branches (family_id, name)
select f.id, 'Main line'
from public.families f
where not exists (select 1 from public.family_branches b where b.family_id = f.id);

create or replace function public.create_family_with_owner(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  fid uuid;
begin
  insert into public.families (name) values (coalesce(nullif(trim(p_name), ''), 'My family'))
  returning id into fid;
  insert into public.family_members (family_id, user_id, role)
  values (fid, auth.uid(), 'owner');
  insert into public.family_branches (family_id, name)
  values (fid, 'Main line');
  return fid;
end;
$$;
-- endregion

-- region branch write helper (owner unrestricted; no branch rows = whole tree; else branch list)
create or replace function public.person_branch_allowed(p_family uuid, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_family_owner(p_family)
    or (
      public.has_family_role(p_family, 'contributor')
      and not exists (
        select 1 from public.family_branch_members fbm
        where fbm.family_id = p_family and fbm.user_id = auth.uid()
      )
    )
    or (
      public.has_family_role(p_family, 'contributor')
      and p_branch is not null
      and exists (
        select 1 from public.family_branch_members fbm
        where fbm.family_id = p_family
          and fbm.user_id = auth.uid()
          and fbm.branch_id = p_branch
      )
    );
$$;
-- endregion

-- region RLS new tables
alter table public.family_branches enable row level security;
alter table public.family_branch_members enable row level security;

create policy family_branches_select on public.family_branches
for select using (public.is_family_member(family_id));

create policy family_branches_insert on public.family_branches
for insert with check (public.has_family_role(family_id, 'editor'));

create policy family_branches_update on public.family_branches
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));

create policy family_branches_delete on public.family_branches
for delete using (public.is_family_owner(family_id));

create policy family_branch_members_select on public.family_branch_members
for select using (public.is_family_member(family_id));

create policy family_branch_members_insert on public.family_branch_members
for insert with check (public.is_family_owner(family_id));

create policy family_branch_members_delete on public.family_branch_members
for delete using (public.is_family_owner(family_id));
-- endregion

-- region persons policies (replace insert/update)
drop policy if exists persons_insert on public.persons;
drop policy if exists persons_update on public.persons;

create policy persons_insert on public.persons
for insert with check (
  public.has_family_role(family_id, 'contributor')
  and public.person_branch_allowed(family_id, primary_branch_id)
);

create policy persons_update on public.persons
for update using (
  public.is_family_owner(family_id)
  or (
    public.has_family_role(family_id, 'editor')
    and public.person_branch_allowed(family_id, primary_branch_id)
  )
)
with check (
  public.is_family_owner(family_id)
  or (
    public.has_family_role(family_id, 'editor')
    and public.person_branch_allowed(family_id, primary_branch_id)
  )
);
-- endregion

commit;
