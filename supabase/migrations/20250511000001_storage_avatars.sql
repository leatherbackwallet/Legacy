-- Public avatars bucket + RLS: path layout family_id/.../filename (first folder = family UUID).

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy avatars_select on storage.objects
for select using (bucket_id = 'avatars');

create policy avatars_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'avatars'
  and split_part(name, '/', 1) in (
    select fm.family_id::text from public.family_members fm where fm.user_id = auth.uid()
  )
);

create policy avatars_update on storage.objects
for update to authenticated
using (
  bucket_id = 'avatars'
  and split_part(name, '/', 1) in (
    select fm.family_id::text from public.family_members fm where fm.user_id = auth.uid()
  )
)
with check (
  bucket_id = 'avatars'
  and split_part(name, '/', 1) in (
    select fm.family_id::text from public.family_members fm where fm.user_id = auth.uid()
  )
);

create policy avatars_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'avatars'
  and split_part(name, '/', 1) in (
    select fm.family_id::text from public.family_members fm where fm.user_id = auth.uid()
  )
);

commit;
