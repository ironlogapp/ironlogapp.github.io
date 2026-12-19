-- Iron Log — progress photos add-on (men only in the app). Run this ONCE in Supabase
-- (SQL Editor → New query → paste → Run), after schema.sql. Safe to run again. It deletes nothing.
--
-- Makes a PRIVATE storage bucket. Each user can see, add and delete only the photos in their own
-- folder (named after their user id). No one else can open them through the app: not other users,
-- not the admin screen, not the leaderboard. (The project owner can still open them in the Supabase
-- dashboard, like any stored file.) Photos are shrunk on the phone to about 150 KB before upload;
-- the bucket refuses anything over 600 KB or that is not a JPEG.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 614400, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 614400, allowed_mime_types = array['image/jpeg'];

drop policy if exists "progress photos: read own" on storage.objects;
drop policy if exists "progress photos: add own" on storage.objects;
drop policy if exists "progress photos: delete own" on storage.objects;

create policy "progress photos: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "progress photos: add own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "progress photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
