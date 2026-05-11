-- Owner-only destructive actions; editors keep insert/update on tree data.
-- Run after 20250511000000_init.sql (required if that file was applied before this policy split).
-- Safe to re-run: drops policies by name then recreates them.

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

drop policy if exists families_update on public.families;
create policy families_update on public.families
for update using (public.is_family_owner(id))
with check (public.is_family_owner(id));

drop policy if exists fm_insert on public.family_members;
drop policy if exists fm_update on public.family_members;
create policy fm_insert on public.family_members
for insert with check (public.is_family_owner(family_id));
create policy fm_update on public.family_members
for update using (public.is_family_owner(family_id))
with check (public.is_family_owner(family_id));

drop policy if exists persons_delete on public.persons;
create policy persons_delete on public.persons
for delete using (public.is_family_owner(family_id));

drop policy if exists couple_write on public.couple_relationships;
drop policy if exists couple_insert on public.couple_relationships;
drop policy if exists couple_update on public.couple_relationships;
drop policy if exists couple_delete on public.couple_relationships;
create policy couple_insert on public.couple_relationships
for insert with check (public.has_family_role(family_id, 'editor'));
create policy couple_update on public.couple_relationships
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));
create policy couple_delete on public.couple_relationships
for delete using (public.is_family_owner(family_id));

drop policy if exists cpr_write on public.child_parent_relationships;
drop policy if exists cpr_insert on public.child_parent_relationships;
drop policy if exists cpr_update on public.child_parent_relationships;
drop policy if exists cpr_delete on public.child_parent_relationships;
create policy cpr_insert on public.child_parent_relationships
for insert with check (public.has_family_role(family_id, 'editor'));
create policy cpr_update on public.child_parent_relationships
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));
create policy cpr_delete on public.child_parent_relationships
for delete using (public.is_family_owner(family_id));

drop policy if exists media_write on public.media;
drop policy if exists media_insert on public.media;
drop policy if exists media_update on public.media;
drop policy if exists media_delete on public.media;
create policy media_insert on public.media
for insert with check (public.has_family_role(family_id, 'editor'));
create policy media_update on public.media
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));
create policy media_delete on public.media
for delete using (public.is_family_owner(family_id));

drop policy if exists events_write on public.events;
drop policy if exists events_insert on public.events;
drop policy if exists events_update on public.events;
drop policy if exists events_delete on public.events;
create policy events_insert on public.events
for insert with check (public.has_family_role(family_id, 'editor'));
create policy events_update on public.events
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));
create policy events_delete on public.events
for delete using (public.is_family_owner(family_id));

drop policy if exists notes_write on public.notes;
drop policy if exists notes_insert on public.notes;
drop policy if exists notes_update on public.notes;
drop policy if exists notes_delete on public.notes;
create policy notes_insert on public.notes
for insert with check (public.has_family_role(family_id, 'editor'));
create policy notes_update on public.notes
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));
create policy notes_delete on public.notes
for delete using (public.is_family_owner(family_id));

drop policy if exists sources_write on public.sources;
drop policy if exists sources_insert on public.sources;
drop policy if exists sources_update on public.sources;
drop policy if exists sources_delete on public.sources;
create policy sources_insert on public.sources
for insert with check (public.has_family_role(family_id, 'editor'));
create policy sources_update on public.sources
for update using (public.has_family_role(family_id, 'editor'))
with check (public.has_family_role(family_id, 'editor'));
create policy sources_delete on public.sources
for delete using (public.is_family_owner(family_id));

drop policy if exists invites_select on public.invitations;
drop policy if exists invites_write on public.invitations;
drop policy if exists invites_insert on public.invitations;
drop policy if exists invites_update on public.invitations;
drop policy if exists invites_delete on public.invitations;
create policy invites_select on public.invitations
for select using (public.is_family_owner(family_id));
create policy invites_insert on public.invitations
for insert with check (public.is_family_owner(family_id));
create policy invites_update on public.invitations
for update using (public.is_family_owner(family_id))
with check (public.is_family_owner(family_id));
create policy invites_delete on public.invitations
for delete using (public.is_family_owner(family_id));

commit;
