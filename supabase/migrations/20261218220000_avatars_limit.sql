-- The app keeps one photo per person and removes the others after each change. Without a limit, somebody
-- calling the API by hand could fill up the storage of the whole project.

-- A policy cannot read the table it protects, so this counts as its owner. It only counts the photos of
-- whoever asks, and the API does not reach this schema.
create function private.own_photo_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)
  from storage.objects
  where bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
$$;

revoke execute on function private.own_photo_count() from public, anon;
grant execute on function private.own_photo_count() to authenticated;

drop policy "People upload to their own folder" on storage.objects;

create policy "People upload to their own folder, up to 10 photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}\.jpg$')
    and (select private.own_photo_count()) < 10
  );
