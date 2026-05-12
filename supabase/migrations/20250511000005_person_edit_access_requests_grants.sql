-- Per-person edit/delete grants for non-owners; access requests visible to workspace owner.
-- Run after 20250511000002_owner_superuser_rls.sql.

begin;

create type public.person_edit_request_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create table public.person_edit_access_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  person_id uuid not null references public.persons (id) on delete cascade,
  requester_id uuid not null references auth.users (id) on delete cascade,
  request_edit boolean not null default true,
  request_delete boolean not null default false,
  message text,
  status public.person_edit_request_status not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint person_edit_requests_at_least_one_flag check (request_edit or request_delete)
);

create unique index person_edit_access_requests_one_pending
  on public.person_edit_access_requests (family_id, requester_id, person_id)
  where status = 'pending';

create index person_edit_access_requests_family_pending_idx
  on public.person_edit_access_requests (family_id)
  where status = 'pending';

create table public.person_edit_grants (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  person_id uuid not null references public.persons (id) on delete cascade,
  can_edit boolean not null default false,
  can_delete boolean not null default false,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  expires_at timestamptz,
  constraint person_edit_grants_at_least_one_flag check (can_edit or can_delete)
);

create unique index person_edit_grants_active_uniq
  on public.person_edit_grants (family_id, user_id, person_id)
  where revoked_at is null;

create index person_edit_grants_user_family_idx on public.person_edit_grants (family_id, user_id)
  where revoked_at is null;

-- region grant helpers (RLS policies)
create or replace function public.person_has_active_edit_grant(p_family uuid, p_person uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.person_edit_grants g
    where g.family_id = p_family
      and g.person_id = p_person
      and g.user_id = auth.uid()
      and g.can_edit = true
      and g.revoked_at is null
      and (g.expires_at is null or g.expires_at > now())
  );
$$;

create or replace function public.person_has_active_delete_grant(p_family uuid, p_person uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.person_edit_grants g
    where g.family_id = p_family
      and g.person_id = p_person
      and g.user_id = auth.uid()
      and g.can_delete = true
      and g.revoked_at is null
      and (g.expires_at is null or g.expires_at > now())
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
    or (
      public.person_has_active_edit_grant(p_family, p_child)
      and (p_parent1 is null or public.person_has_active_edit_grant(p_family, p_parent1))
      and (p_parent2 is null or public.person_has_active_edit_grant(p_family, p_parent2))
    );
$$;

create or replace function public.user_can_write_note_row(
  p_family uuid,
  p_entity_type public.entity_kind,
  p_entity_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_family_owner(p_family)
    or (
      p_entity_type = 'person'::public.entity_kind
      and public.person_has_active_edit_grant(p_family, p_entity_id)
    )
    or (
      p_entity_type <> 'person'::public.entity_kind
      and public.has_family_role(p_family, 'editor')
    );
$$;

create or replace function public.user_can_write_event_or_source_row(
  p_family uuid,
  p_entity_type public.entity_kind,
  p_entity_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_family_owner(p_family)
    or (
      p_entity_type = 'person'::public.entity_kind
      and public.person_has_active_edit_grant(p_family, p_entity_id)
    )
    or (
      p_entity_type <> 'person'::public.entity_kind
      and public.has_family_role(p_family, 'editor')
    );
$$;
-- endregion

-- region RLS: requests & grants
alter table public.person_edit_access_requests enable row level security;
alter table public.person_edit_grants enable row level security;

create policy perar_select on public.person_edit_access_requests
for select using (
  public.is_family_owner(family_id)
  or (
    requester_id = auth.uid()
    and public.is_family_member(family_id)
  )
);

create policy perar_insert on public.person_edit_access_requests
for insert with check (
  requester_id = auth.uid()
  and public.is_family_member(family_id)
  and exists (
    select 1 from public.persons p
    where p.id = person_id and p.family_id = family_id
  )
);

create policy perar_update on public.person_edit_access_requests
for update using (public.is_family_owner(family_id))
with check (public.is_family_owner(family_id));

create policy peg_select on public.person_edit_grants
for select using (
  public.is_family_owner(family_id)
  or (
    user_id = auth.uid()
    and public.is_family_member(family_id)
  )
);

create policy peg_insert on public.person_edit_grants
for insert with check (public.is_family_owner(family_id));

create policy peg_update on public.person_edit_grants
for update using (public.is_family_owner(family_id))
with check (public.is_family_owner(family_id));

create policy peg_delete on public.person_edit_grants
for delete using (public.is_family_owner(family_id));
-- endregion

-- region replace tree write policies (non-owners need per-person grants)
drop policy if exists persons_update on public.persons;
create policy persons_update on public.persons
for update using (
  public.is_family_owner(family_id)
  or public.person_has_active_edit_grant(family_id, id)
)
with check (
  public.is_family_owner(family_id)
  or public.person_has_active_edit_grant(family_id, id)
);

drop policy if exists persons_delete on public.persons;
create policy persons_delete on public.persons
for delete using (
  public.is_family_owner(family_id)
  or public.person_has_active_delete_grant(family_id, id)
);

drop policy if exists couple_insert on public.couple_relationships;
drop policy if exists couple_update on public.couple_relationships;
create policy couple_insert on public.couple_relationships
for insert with check (public.user_can_write_couple_row(family_id, person1_id, person2_id));
create policy couple_update on public.couple_relationships
for update using (public.user_can_write_couple_row(family_id, person1_id, person2_id))
with check (public.user_can_write_couple_row(family_id, person1_id, person2_id));

drop policy if exists cpr_insert on public.child_parent_relationships;
drop policy if exists cpr_update on public.child_parent_relationships;
create policy cpr_insert on public.child_parent_relationships
for insert with check (
  public.user_can_write_cpr_row(family_id, child_id, parent1_id, parent2_id)
);
create policy cpr_update on public.child_parent_relationships
for update using (
  public.user_can_write_cpr_row(family_id, child_id, parent1_id, parent2_id)
)
with check (
  public.user_can_write_cpr_row(family_id, child_id, parent1_id, parent2_id)
);

drop policy if exists media_insert on public.media;
drop policy if exists media_update on public.media;
drop policy if exists media_delete on public.media;
create policy media_insert on public.media
for insert with check (
  public.is_family_owner(family_id)
  or (
    owner_type = 'person'::public.media_owner_type
    and public.person_has_active_edit_grant(family_id, owner_id)
  )
  or (
    owner_type = 'family'::public.media_owner_type
    and public.has_family_role(family_id, 'editor')
  )
);
create policy media_update on public.media
for update using (
  public.is_family_owner(family_id)
  or (
    owner_type = 'person'::public.media_owner_type
    and public.person_has_active_edit_grant(family_id, owner_id)
  )
  or (
    owner_type = 'family'::public.media_owner_type
    and public.has_family_role(family_id, 'editor')
  )
)
with check (
  public.is_family_owner(family_id)
  or (
    owner_type = 'person'::public.media_owner_type
    and public.person_has_active_edit_grant(family_id, owner_id)
  )
  or (
    owner_type = 'family'::public.media_owner_type
    and public.has_family_role(family_id, 'editor')
  )
);
create policy media_delete on public.media
for delete using (
  public.is_family_owner(family_id)
  or (
    owner_type = 'person'::public.media_owner_type
    and public.person_has_active_delete_grant(family_id, owner_id)
  )
);

drop policy if exists events_insert on public.events;
drop policy if exists events_update on public.events;
create policy events_insert on public.events
for insert with check (
  public.user_can_write_event_or_source_row(family_id, entity_type, entity_id)
);
create policy events_update on public.events
for update using (
  public.user_can_write_event_or_source_row(family_id, entity_type, entity_id)
)
with check (
  public.user_can_write_event_or_source_row(family_id, entity_type, entity_id)
);

drop policy if exists notes_insert on public.notes;
drop policy if exists notes_update on public.notes;
drop policy if exists notes_delete on public.notes;
create policy notes_insert on public.notes
for insert with check (
  public.user_can_write_note_row(family_id, entity_type, entity_id)
);
create policy notes_update on public.notes
for update using (
  public.user_can_write_note_row(family_id, entity_type, entity_id)
)
with check (
  public.user_can_write_note_row(family_id, entity_type, entity_id)
);
create policy notes_delete on public.notes
for delete using (
  public.is_family_owner(family_id)
  or (
    entity_type = 'person'::public.entity_kind
    and public.person_has_active_edit_grant(family_id, entity_id)
  )
);

drop policy if exists sources_insert on public.sources;
drop policy if exists sources_update on public.sources;
create policy sources_insert on public.sources
for insert with check (
  public.user_can_write_event_or_source_row(family_id, entity_type, entity_id)
);
create policy sources_update on public.sources
for update using (
  public.user_can_write_event_or_source_row(family_id, entity_type, entity_id)
)
with check (
  public.user_can_write_event_or_source_row(family_id, entity_type, entity_id)
);
-- endregion

-- region RPCs (RLS blocks non-owners from updating requests / grants)
create or replace function public.review_person_edit_request(
  p_request_id uuid,
  p_approve boolean,
  p_grant_edit boolean,
  p_grant_delete boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.person_edit_access_requests%rowtype;
begin
  select * into strict r
  from public.person_edit_access_requests
  where id = p_request_id
  for update;

  if not public.is_family_owner(r.family_id) then
    raise exception 'not_owner';
  end if;

  if r.status <> 'pending'::public.person_edit_request_status then
    raise exception 'not_pending';
  end if;

  if p_approve then
    if not p_grant_edit and not p_grant_delete then
      raise exception 'no_grants';
    end if;

    update public.person_edit_grants
    set revoked_at = now()
    where family_id = r.family_id
      and user_id = r.requester_id
      and person_id = r.person_id
      and revoked_at is null;

    insert into public.person_edit_grants (
      family_id, user_id, person_id, can_edit, can_delete, granted_by
    ) values (
      r.family_id, r.requester_id, r.person_id, p_grant_edit, p_grant_delete, auth.uid()
    );
  end if;

  update public.person_edit_access_requests
  set
    status = case when p_approve then 'approved'::public.person_edit_request_status else 'rejected'::public.person_edit_request_status end,
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = p_request_id;
end;
$$;

grant execute on function public.review_person_edit_request(uuid, boolean, boolean, boolean) to authenticated;

create or replace function public.cancel_person_edit_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.person_edit_access_requests%rowtype;
begin
  select * into strict r
  from public.person_edit_access_requests
  where id = p_request_id
  for update;

  if r.requester_id <> auth.uid() then
    raise exception 'not_requester';
  end if;

  if r.status <> 'pending'::public.person_edit_request_status then
    raise exception 'not_pending';
  end if;

  update public.person_edit_access_requests
  set status = 'cancelled'::public.person_edit_request_status
  where id = p_request_id;
end;
$$;

grant execute on function public.cancel_person_edit_request(uuid) to authenticated;
-- endregion

commit;
