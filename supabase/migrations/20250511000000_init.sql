-- Family Tree schema per Leagcy.md §6; canonical couple order; nullable parents.
-- Run in Supabase SQL editor or via Supabase CLI.

begin;

create extension if not exists "pgcrypto";

-- region enums
create type public.family_role as enum (
  'owner',
  'family_admin',
  'editor',
  'contributor',
  'viewer'
);

create type public.invitation_status as enum ('pending', 'accepted', 'expired', 'revoked');

create type public.living_status as enum ('living', 'deceased', 'unknown');

create type public.couple_relationship_type as enum (
  'married_spouse',
  'unmarried_partner',
  'engaged_partner',
  'former_partner',
  'divorced_partner',
  'separated_partner',
  'widowed_partner'
);

create type public.couple_status as enum ('active', 'ended');

create type public.lineage_type as enum (
  'biological',
  'adopted',
  'step',
  'guardianship',
  'foster',
  'donor',
  'unknown'
);

create type public.household_type as enum ('unknown', 'nuclear', 'blended', 'single_parent');

create type public.entity_kind as enum (
  'person',
  'couple_relationship',
  'child_parent_relationship',
  'media',
  'note',
  'source',
  'event',
  'family'
);

create type public.visibility_level as enum (
  'family',
  'admin_only',
  'private_creator',
  'hidden_living'
);

create type public.media_owner_type as enum ('person', 'family');

create type public.audit_action as enum (
  'insert',
  'update',
  'delete',
  'merge',
  'invite',
  'accept_invite'
);
-- endregion

-- region core tables
create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My family',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.family_role not null default 'editor',
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);

create table public.persons (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  first_name text not null default '',
  middle_name text,
  last_name text not null default '',
  family_name text,
  preferred_name text,
  full_name_display text,
  maiden_name text,
  nickname text,
  gender text,
  pronouns text,
  living_status public.living_status not null default 'unknown',
  birth_date date,
  birth_date_precision text,
  death_date date,
  death_date_precision text,
  birth_place text,
  death_place text,
  phone_number text,
  email text,
  address text,
  short_bio text,
  long_bio text,
  profile_photo_url text,
  gallery_media_ids uuid[] not null default '{}',
  notes_count integer not null default 0,
  source_count integer not null default 0,
  visibility_level public.visibility_level not null default 'family',
  duplicate_candidate_ids uuid[] not null default '{}',
  created_by uuid references auth.users (id),
  updated_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint persons_no_self_in_dupes check (id <> all (duplicate_candidate_ids))
);

create table public.couple_relationships (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  person1_id uuid not null references public.persons (id) on delete cascade,
  person2_id uuid not null references public.persons (id) on delete cascade,
  relationship_type public.couple_relationship_type not null,
  start_date date,
  end_date date,
  place text,
  status public.couple_status not null default 'active',
  notes text,
  source_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint couple_distinct check (person1_id <> person2_id),
  constraint couple_canonical_order check (person1_id < person2_id)
);

create table public.child_parent_relationships (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  child_id uuid not null references public.persons (id) on delete cascade,
  parent1_id uuid references public.persons (id) on delete set null,
  parent2_id uuid references public.persons (id) on delete set null,
  parent1_lineage_type public.lineage_type,
  parent2_lineage_type public.lineage_type,
  household_type public.household_type not null default 'unknown',
  notes text,
  source_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint child_parent_at_least_one_parent check (parent1_id is not null or parent2_id is not null),
  constraint child_not_own_parent check (
    child_id <> parent1_id and child_id <> parent2_id
  ),
  constraint parents_distinct check (
    parent1_id is null or parent2_id is null or parent1_id <> parent2_id
  )
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  owner_type public.media_owner_type not null,
  owner_id uuid not null,
  file_url text not null,
  thumbnail_url text,
  media_type text not null,
  caption text,
  alt_text text,
  taken_at timestamptz,
  uploaded_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  entity_type public.entity_kind not null,
  entity_id uuid not null,
  event_type text not null,
  event_date date,
  date_precision text,
  place text,
  description text,
  media_ids uuid[] not null default '{}',
  source_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  entity_type public.entity_kind not null,
  entity_id uuid not null,
  content text not null,
  visibility_level public.visibility_level not null default 'family',
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  entity_type public.entity_kind not null,
  entity_id uuid not null,
  title text not null,
  source_type text,
  url text,
  citation_text text,
  reliability_score numeric(4, 2),
  attachment_media_id uuid references public.media (id) on delete set null,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  actor_id uuid references auth.users (id),
  action_type public.audit_action not null,
  target_type public.entity_kind not null,
  target_id uuid not null,
  before_json jsonb,
  after_json jsonb,
  created_at timestamptz not null default now()
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  email_or_phone text not null,
  role public.family_role not null default 'viewer',
  status public.invitation_status not null default 'pending',
  invite_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz
);
-- endregion

-- region indexes
create index persons_family_idx on public.persons (family_id);
create index couple_family_idx on public.couple_relationships (family_id);
create index couple_p1_idx on public.couple_relationships (person1_id);
create index couple_p2_idx on public.couple_relationships (person2_id);
create index cpr_family_idx on public.child_parent_relationships (family_id);
create index cpr_child_idx on public.child_parent_relationships (child_id);
create index notes_entity_idx on public.notes (entity_type, entity_id);
create index audit_family_created_idx on public.audit_logs (family_id, created_at desc);
create index invitations_token_idx on public.invitations (invite_token) where status = 'pending';
-- endregion

-- region updated_at triggers
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger families_updated before update on public.families
for each row execute function public.set_updated_at();

create trigger persons_updated before update on public.persons
for each row execute function public.set_updated_at();

create trigger couple_updated before update on public.couple_relationships
for each row execute function public.set_updated_at();

create trigger cpr_updated before update on public.child_parent_relationships
for each row execute function public.set_updated_at();

create trigger notes_updated before update on public.notes
for each row execute function public.set_updated_at();
-- endregion

-- region denormalized counts
create or replace function public.trg_notes_adjust_counts()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.entity_type = 'person' then
      update public.persons set notes_count = notes_count + 1 where id = new.entity_id;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.entity_type = 'person' then
      update public.persons set notes_count = greatest(notes_count - 1, 0) where id = old.entity_id;
    end if;
    return old;
  end if;
  return null;
end;
$$;

create trigger notes_count_ins after insert on public.notes
for each row execute function public.trg_notes_adjust_counts();

create trigger notes_count_del after delete on public.notes
for each row execute function public.trg_notes_adjust_counts();

create or replace function public.trg_sources_adjust_counts()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.entity_type = 'person' then
      update public.persons set source_count = source_count + 1 where id = new.entity_id;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.entity_type = 'person' then
      update public.persons set source_count = greatest(source_count - 1, 0) where id = old.entity_id;
    end if;
    return old;
  end if;
  return null;
end;
$$;

create trigger sources_count_ins after insert on public.sources
for each row execute function public.trg_sources_adjust_counts();

create trigger sources_count_del after delete on public.sources
for each row execute function public.trg_sources_adjust_counts();
-- endregion

-- region RLS helpers
create or replace function public.is_family_member(p_family uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.family_members fm
    where fm.family_id = p_family and fm.user_id = auth.uid()
  );
$$;

create or replace function public.family_role_rank(p_role public.family_role)
returns int
language sql
immutable
as $$
  select case p_role
    when 'viewer' then 1
    when 'contributor' then 2
    when 'editor' then 3
    when 'family_admin' then 4
    when 'owner' then 5
  end;
$$;

create or replace function public.has_family_role(p_family uuid, p_min public.family_role)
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
      and public.family_role_rank(fm.role) >= public.family_role_rank(p_min)
  );
$$;

/* True when the current user is the workspace owner (superuser) for that family. */
create or replace function public.is_family_owner(p_family uuid)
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
      and fm.role = 'owner'
  );
$$;
-- endregion

-- region enable RLS
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.persons enable row level security;
alter table public.couple_relationships enable row level security;
alter table public.child_parent_relationships enable row level security;
alter table public.media enable row level security;
alter table public.events enable row level security;
alter table public.notes enable row level security;
alter table public.sources enable row level security;
alter table public.audit_logs enable row level security;
alter table public.invitations enable row level security;
-- endregion

-- region policies families
create policy families_select on public.families
for select using (public.is_family_member(id));

create policy families_update on public.families
for update using (public.is_family_owner(id))
with check (public.is_family_owner(id));
-- endregion

-- region bootstrap RPCs (avoid empty-family hijack; first member only inside definer)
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
  return fid;
end;
$$;

grant execute on function public.create_family_with_owner(text) to authenticated;

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.invitations%rowtype;
begin
  select *
    into strict inv
  from public.invitations
  where invite_token = p_token
    and status = 'pending'
    and expires_at > now()
  for update;

  insert into public.family_members (family_id, user_id, role)
  values (inv.family_id, auth.uid(), inv.role);

  update public.invitations
    set status = 'accepted', accepted_at = now()
  where id = inv.id;

  return inv.family_id;
end;
$$;

grant execute on function public.accept_invitation(text) to authenticated;

-- endregion

-- region policies family_members
create policy fm_select on public.family_members
for select using (public.is_family_member(family_id));

create policy fm_insert on public.family_members
for insert with check (public.is_family_owner(family_id));

create policy fm_update on public.family_members
for update using (public.is_family_owner(family_id))
with check (public.is_family_owner(family_id));

create policy fm_delete on public.family_members
for delete using (public.has_family_role(family_id, 'owner'));
-- endregion

-- region policies persons
create policy persons_select on public.persons
for select using (public.is_family_member(family_id));

create policy persons_insert on public.persons
for insert with check (
  public.has_family_role(family_id, 'contributor')
);

create policy persons_update on public.persons
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));

create policy persons_delete on public.persons
for delete using (public.is_family_owner(family_id));
-- endregion

-- region policies couples
create policy couple_select on public.couple_relationships
for select using (public.is_family_member(family_id));

create policy couple_insert on public.couple_relationships
for insert with check (public.has_family_role(family_id, 'editor'));

create policy couple_update on public.couple_relationships
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));

create policy couple_delete on public.couple_relationships
for delete using (public.is_family_owner(family_id));
-- endregion

-- region policies child_parent
create policy cpr_select on public.child_parent_relationships
for select using (public.is_family_member(family_id));

create policy cpr_insert on public.child_parent_relationships
for insert with check (public.has_family_role(family_id, 'editor'));

create policy cpr_update on public.child_parent_relationships
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));

create policy cpr_delete on public.child_parent_relationships
for delete using (public.is_family_owner(family_id));
-- endregion

-- region policies media
create policy media_select on public.media
for select using (public.is_family_member(family_id));

create policy media_insert on public.media
for insert with check (public.has_family_role(family_id, 'editor'));

create policy media_update on public.media
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));

create policy media_delete on public.media
for delete using (public.is_family_owner(family_id));
-- endregion

-- region policies events / notes / sources
create policy events_select on public.events
for select using (public.is_family_member(family_id));

create policy events_insert on public.events
for insert with check (public.has_family_role(family_id, 'editor'));

create policy events_update on public.events
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));

create policy events_delete on public.events
for delete using (public.is_family_owner(family_id));

create policy notes_select on public.notes
for select using (public.is_family_member(family_id));

create policy notes_insert on public.notes
for insert with check (public.has_family_role(family_id, 'editor'));

create policy notes_update on public.notes
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));

create policy notes_delete on public.notes
for delete using (public.is_family_owner(family_id));

create policy sources_select on public.sources
for select using (public.is_family_member(family_id));

create policy sources_insert on public.sources
for insert with check (public.has_family_role(family_id, 'editor'));

create policy sources_update on public.sources
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));

create policy sources_delete on public.sources
for delete using (public.is_family_owner(family_id));
-- endregion

-- region policies audit / invitations
create policy audit_select on public.audit_logs
for select using (public.is_family_member(family_id));

create policy audit_insert on public.audit_logs
for insert with check (
  public.has_family_role(family_id, 'contributor')
  and (actor_id = auth.uid() or actor_id is null)
);

create policy invites_select on public.invitations
for select using (public.is_family_owner(family_id));

create policy invites_insert on public.invitations
for insert with check (public.is_family_owner(family_id));

create policy invites_update on public.invitations
for update using (public.is_family_owner(family_id))
with check (public.is_family_owner(family_id));

create policy invites_delete on public.invitations
for delete using (public.is_family_owner(family_id));
-- endregion

-- region bootstrap: first family member becomes owner (app creates family then inserts member)
-- No extra policy needed beyond fm_insert for self-join.

commit;
