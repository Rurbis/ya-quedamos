-- Deletes the caller's account, and with it the profile and every session (SPEC-identity §4).
-- It takes no arguments on purpose: there is no way to name somebody else's account.

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller constant uuid := auth.uid();
  signed_in_at timestamptz;
begin
  -- Somebody holding an unlocked phone should not be able to do this, so the sign-in must be recent.
  -- The session row also proves that this token was not revoked.
  select session.created_at
    into signed_in_at
    from auth.sessions as session
    where session.id = (auth.jwt() ->> 'session_id')::uuid
      and session.user_id = caller;

  if signed_in_at is null or signed_in_at < now() - interval '15 minutes' then
    raise exception 'recent_sign_in_required';
  end if;

  -- Files can only be removed through the Storage API, so the app does it first.
  -- https://supabase.com/docs/guides/storage/management/delete-objects
  if exists (
    select 1
      from storage.objects as object
      where object.bucket_id = 'avatars'
        and (storage.foldername(object.name))[1] = caller::text
  ) then
    raise exception 'photo_not_deleted';
  end if;

  delete from auth.users where id = caller;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
