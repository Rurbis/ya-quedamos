-- Adding as a friend anybody who appears in one's Plans, also those who already left them, and who to
-- suggest (SPEC-friends.md §3 and §5).

-- Whether the caller can open a Plan where that person is or was. It only goes one way: whoever left a
-- Plan no longer sees who is in it.
create function private.appears_in_my_plans(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.plan_members as mine
    join public.plan_members as theirs on theirs.plan_id = mine.plan_id
    join public.plans as plan on plan.id = mine.plan_id
    where mine.user_id = auth.uid() and mine.status = 'active'
      and theirs.user_id = person and plan.status <> 'trashed'
  )
$$;

-- The same as before, with those who left a Plan of the caller.
create or replace function private.may_see_person(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.are_friends(auth.uid(), person)
    or private.appears_in_my_plans(person)
    or (private.waiting_request(person, auth.uid())).id is not null
    or exists (
      select 1
      from public.plan_member_invites as invite
      join public.plan_members as admin on admin.id = invite.created_by_member_id
      where invite.person_id = auth.uid() and admin.user_id = person
        and private.still_stands(invite)
    )
$$;

create or replace function public.ask_to_be_friends(person_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.appears_in_my_plans(person_id)
    and (private.waiting_request(person_id, auth.uid())).id is null
  then
    raise exception 'person_not_found';
  end if;
  return private.ask_friend(person_id);
end;
$$;

-- Who the caller may want to add: those of their Plans, first the ones they share more with. Somebody
-- they already asked stays, with the request, to take it back. Whoever blocked them also shows up: that
-- is never told.
create function public.friend_suggestions()
returns table (
  id uuid,
  name text,
  photo_path text,
  plans_in_common integer,
  last_plan text,
  request_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with known as (
    select
      theirs.user_id as person_id,
      count(*)::integer as plans,
      max(plan.last_activity_at) as last_activity_at,
      (array_agg(plan.name order by plan.last_activity_at desc, plan.id))[1] as last_plan
    from public.plan_members as mine
    join public.plan_members as theirs on theirs.plan_id = mine.plan_id
    join public.plans as plan on plan.id = mine.plan_id
    where mine.user_id = auth.uid() and mine.status = 'active'
      and theirs.user_id <> auth.uid() and plan.status <> 'trashed'
    group by theirs.user_id
  )
  select
    person.id, person.display_name, person.avatar_path, known.plans, known.last_plan,
    (private.waiting_request(auth.uid(), person.id)).id
  from known
  join public.profiles as person on person.id = known.person_id
  left join public.friend_settings as settings on settings.person_id = person.id
  where person.display_name is not null
    and coalesce(settings.takes_requests, true)
    and private.friend_state(person.id) in ('none', 'sent')
  order by known.plans desc, known.last_activity_at desc, person.id
  limit 50
$$;

revoke execute on function private.appears_in_my_plans(uuid) from public, anon;
revoke execute on function public.friend_suggestions() from public, anon;
grant execute on function public.friend_suggestions() to authenticated;
