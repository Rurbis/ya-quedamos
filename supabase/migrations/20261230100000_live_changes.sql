-- What somebody does in a Plan shows on the screens of the others (SPEC-notifications.md §3).
--
-- Until now an open app only asked again when a notice reached the bell. Who had turned a group of notices
-- off saw nothing change, and what has no notice, such as an expense somebody edits, never showed by itself.
--
-- Now the database tells each person that something of theirs changed, in a private channel that only they
-- can listen to. The message says nothing else: the app asks for its screen again, with the usual access
-- rules. Source: https://supabase.com/docs/guides/realtime/broadcast#broadcast-from-the-database

-- Listening only. Without a policy to insert, nobody can send anything in a channel.
create policy "People listen to their own channel"
  on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) = 'person:' || (select auth.uid())::text
  );

-- Also whoever made the change, who may have the app open somewhere else, such as on their computer.
create function private.tell(people uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send('{}', 'changed', 'person:' || person::text, true)
  from unnest(people) as person;
end;
$$;

-- Everything that changes in a Plan is written down in its activity.
create function private.tell_about_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell(array(
    select distinct member.user_id
    from added
    join public.plan_members as member on member.plan_id = added.plan_id
    where member.user_id is not null
      -- Also whoever was just taken out of the Plan, who no longer is an active member.
      and (member.status = 'active' or member.id = added.entity_id)
  ));
  return null;
end;
$$;

create trigger tell_about_activity
  after insert on public.activity_log
  referencing new table as added
  for each statement execute function private.tell_about_activity();

-- Except who asks to come in, who is not a member yet: the admins hear of it, and they of the answer.
create function private.tell_about_join_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell(array(
    select member.user_id
    from private.reachable_members(new.plan_id) as member
    where member.role = 'admin'
    union
    select new.user_id
  ));
  return null;
end;
$$;

create trigger tell_about_join_request
  after insert or update of status on public.join_requests
  for each row execute function private.tell_about_join_request();

-- And a reminder, which changes nothing in the Plan. The other notices come with a change of the above.
create function private.tell_about_reminder()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell(array[new.user_id]);
  return null;
end;
$$;

create trigger tell_about_reminder
  after insert on public.notifications
  for each row when (new.in_bell and new.kind = 'debt_reminder')
  execute function private.tell_about_reminder();

-- Nobody listens to the table of notices anymore.
alter publication supabase_realtime drop table public.notifications;

revoke execute on function
  private.tell(uuid[]),
  private.tell_about_activity(),
  private.tell_about_join_request(),
  private.tell_about_reminder()
from public;
