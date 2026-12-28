-- Inviting somebody to a Plan without a link (SPEC-friends.md §3). An admin chooses the person, so the
-- person is who decides: they get in the moment they say yes.

create table public.plan_member_invites (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  created_by_member_id uuid not null,
  -- The member without an account whose place they get.
  claimed_member_id uuid,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  decided_at timestamptz,

  constraint plan_member_invites_status_known
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  constraint plan_member_invites_creator_in_plan
    foreign key (plan_id, created_by_member_id) references public.plan_members (plan_id, id),
  constraint plan_member_invites_claimed_in_plan
    foreign key (plan_id, claimed_member_id) references public.plan_members (plan_id, id)
);
create unique index plan_member_invites_one_pending
  on public.plan_member_invites (plan_id, person_id) where status = 'pending';
create index plan_member_invites_person on public.plan_member_invites (person_id);

revoke all on public.plan_member_invites from anon, authenticated;
alter table public.plan_member_invites enable row level security;

create trigger forget_its_notices
  after delete on public.plan_member_invites
  for each row execute function private.forget_notices_of_row();

-- Like a link: it ends by itself, when the Plan is put away and when whoever made it leaves.
create function private.still_stands(invite public.plan_member_invites)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select invite.status = 'pending'
    and invite.expires_at > now()
    and exists (select 1 from public.plans where id = invite.plan_id and status = 'active')
    and exists (
      select 1
      from public.plan_members
      where id = invite.created_by_member_id and status = 'active'
    )
$$;

-- Whom the caller can invite: friends and people they already share a Plan with.
create function private.may_invite(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select person <> auth.uid()
    and not private.has_blocked(auth.uid(), person)
    and (private.are_friends(auth.uid(), person) or private.share_a_plan(auth.uid(), person))
    and exists (select 1 from public.profiles where id = person and display_name is not null)
$$;

/*
 * Gives somebody a place in a Plan: the one they get, or a new one. Whatever was waiting for them to come
 * in is over.
 */
create function private.seat(plan uuid, person uuid, place_id uuid)
returns public.plan_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile public.profiles;
  place public.plan_members;
begin
  select * into profile from public.profiles where id = person;
  if place_id is null then
    insert into public.plan_members (plan_id, user_id, display_name, avatar_path, position)
      values (
        plan, profile.id, profile.display_name, profile.avatar_path, private.next_position(plan)
      )
      returning * into place;
  else
    update public.plan_members
      set user_id = profile.id, display_name = profile.display_name,
          avatar_path = profile.avatar_path, status = 'active'
      where id = place_id
      returning * into place;
  end if;

  perform private.forget_notice('plan_invite', invite.id)
    from public.plan_member_invites as invite
    where invite.plan_id = plan and invite.person_id = person and invite.status = 'pending';
  update public.plan_member_invites as invite
    set status = 'accepted', decided_at = now()
    where invite.plan_id = plan and invite.person_id = person and invite.status = 'pending';
  return place;
end;
$$;

-- The same as before, with private.seat().
create or replace function public.approve_join_request(
  plan_id uuid,
  request_id uuid,
  claimed_member_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  request constant public.join_requests := private.find_request(me.plan_id, request_id);
  place public.plan_members;
  changes jsonb := '{}';
begin
  select * into place
    from public.plan_members as member
    where member.plan_id = me.plan_id and member.user_id = request.user_id;

  if claimed_member_id is not null then
    if place.id is not null then
      raise exception 'has_own_place';
    end if;
    place := private.find_member(me.plan_id, claimed_member_id);
    if place.user_id is not null then
      raise exception 'place_taken';
    end if;
    changes := jsonb_build_object('claimed', place.display_name);
  else
    perform private.require_room(me.plan_id);
  end if;

  place := private.seat(me.plan_id, request.user_id, place.id);
  update public.join_requests
    set status = 'approved', member_id = place.id, decided_by_member_id = me.id, decided_at = now()
    where id = request.id;
  perform private.log_activity(me, 'member.joined', 'member', place.id, changes);
end;
$$;

-- ── The admins ──────────────────────────────────────────────────────────────────────────────────

/*
 * Whom an admin can invite, friends first, and who has an invitation already. `state`: 'free', 'invited',
 * 'declined' (they said no a few days ago) or 'asked' (they asked to come in with a link).
 */
create function public.people_to_invite(plan_id uuid)
returns table (
  id uuid,
  name text,
  photo_path text,
  is_friend boolean,
  was_member boolean,
  state text,
  invite_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant public.plan_members :=
    private.enter_plan(people_to_invite.plan_id, needs_admin => true, needs_active => false);
begin
  return query
    with standing as (
      select invite.id, invite.person_id
      from public.plan_member_invites as invite
      where invite.plan_id = me.plan_id and private.still_stands(invite)
    ),
    known as (
      select case when person_a = me.user_id then person_b else person_a end as person_id
      from public.friendships
      where me.user_id in (person_a, person_b)
      union
      select theirs.user_id
      from public.plan_members as mine
      join public.plans as plan on plan.id = mine.plan_id and plan.status <> 'trashed'
      join public.plan_members as theirs on theirs.plan_id = mine.plan_id
      where mine.user_id = me.user_id and mine.status = 'active'
        and theirs.user_id is not null and theirs.status = 'active'
      union
      select person_id from standing
    )
    select
      person.id, person.display_name, person.avatar_path,
      private.are_friends(me.user_id, person.id),
      member.id is not null,
      case
        when standing.id is not null then 'invited'
        when exists (
          select 1
          from public.join_requests as request
          where request.plan_id = me.plan_id and request.user_id = person.id
            and request.status = 'pending'
        ) then 'asked'
        when exists (
          select 1
          from public.plan_member_invites as invite
          where invite.plan_id = me.plan_id and invite.person_id = person.id
            and invite.status = 'declined' and invite.decided_at > now() - interval '7 days'
        ) then 'declined'
        else 'free'
      end,
      standing.id
    from known
    join public.profiles as person on person.id = known.person_id
    left join standing on standing.person_id = person.id
    left join public.plan_members as member
      on member.plan_id = me.plan_id and member.user_id = person.id
    where person.id <> me.user_id and person.display_name is not null
      and member.status is distinct from 'active'
      and (standing.id is not null or not private.has_blocked(me.user_id, person.id))
    order by private.are_friends(me.user_id, person.id) desc, lower(person.display_name), person.id;
end;
$$;

create function public.invite_person(
  plan_id uuid,
  person_id uuid,
  claimed_member_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant public.plan_members := private.enter_plan(invite_person.plan_id, needs_admin => true);
  invited constant uuid := invite_person.person_id;
  person_name constant text := (select display_name from public.profiles where id = invited);
  place public.plan_members;
  claimed public.plan_members;
  new_invite public.plan_member_invites;
begin
  select * into new_invite
    from public.plan_member_invites as invite
    where invite.plan_id = me.plan_id and invite.person_id = invited and invite.status = 'pending';
  if private.still_stands(new_invite) then
    return new_invite.id;
  end if;
  if not private.may_invite(invited) then
    raise exception 'person_not_reachable';
  end if;

  select * into place
    from public.plan_members as member
    where member.plan_id = me.plan_id and member.user_id = invited;
  if place.status = 'active' then
    raise exception 'already_member';
  end if;
  if exists (
    select 1
    from public.join_requests as request
    where request.plan_id = me.plan_id and request.user_id = invited and request.status = 'pending'
  ) then
    raise exception 'has_asked';
  end if;
  if exists (
    select 1
    from public.plan_member_invites as invite
    where invite.plan_id = me.plan_id and invite.person_id = invited
      and invite.status = 'declined' and invite.decided_at > now() - interval '7 days'
  ) then
    raise exception 'declined_recently';
  end if;
  if (
    select count(*)
    from public.plan_member_invites as invite
    where invite.plan_id = me.plan_id and invite.person_id = invited
      and invite.created_at > now() - interval '1 day'
  ) >= 3 then
    raise exception 'invited_too_often';
  end if;
  if (
    select count(*)
    from public.plan_member_invites as invite
    where invite.plan_id = me.plan_id and private.still_stands(invite)
  ) >= 50 then
    raise exception 'too_many_person_invites';
  end if;

  if claimed_member_id is not null then
    if place.id is not null then
      raise exception 'has_own_place';
    end if;
    claimed := private.find_member(me.plan_id, invite_person.claimed_member_id);
    if claimed.user_id is not null then
      raise exception 'place_taken';
    end if;
    if exists (
      select 1
      from public.plan_member_invites as invite
      where invite.plan_id = me.plan_id and invite.claimed_member_id = claimed.id
        and private.still_stands(invite)
    ) then
      raise exception 'place_promised';
    end if;
  else
    perform private.require_room(me.plan_id);
  end if;

  -- One that nobody could accept anymore leaves its place to the new one.
  update public.plan_member_invites as invite
    set status = 'cancelled', decided_at = now()
    where invite.plan_id = me.plan_id and invite.person_id = invited and invite.status = 'pending';
  insert into public.plan_member_invites (
    plan_id, person_id, created_by_member_id, claimed_member_id
  )
    values (me.plan_id, invited, me.id, claimed.id)
    returning * into new_invite;
  perform private.log_activity(
    me, 'person.invited', 'invite', new_invite.id,
    jsonb_strip_nulls(jsonb_build_object('name', person_name, 'claimed', claimed.display_name))
  );
  -- Whoever blocked the admin hears nothing, and the admin is not told.
  if not private.has_blocked(invited, me.user_id) then
    perform private.notify(
      invited, me.plan_id, 'plan_invite', new_invite.id, private.notice_facts(me.plan_id, me.id)
    );
    perform private.tell(array[invited]);
  end if;
  return new_invite.id;
end;
$$;

create function public.cancel_person_invite(plan_id uuid, invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant public.plan_members :=
    private.enter_plan(cancel_person_invite.plan_id, needs_admin => true);
  invite public.plan_member_invites;
begin
  update public.plan_member_invites as gone
    set status = 'cancelled', decided_at = now()
    where gone.id = cancel_person_invite.invite_id and gone.plan_id = me.plan_id
      and gone.status = 'pending'
    returning * into invite;
  if invite.id is null then
    raise exception 'person_invite_not_found';
  end if;
  perform private.forget_notice('plan_invite', invite.id);
  perform private.log_activity(
    me, 'person.uninvited', 'invite', invite.id,
    jsonb_build_object(
      'name', (select display_name from public.profiles where id = invite.person_id)
    )
  );
  perform private.tell(array[invite.person_id]);
end;
$$;

-- ── The person who is invited ───────────────────────────────────────────────────────────────────

create function public.my_plan_invites()
returns table (
  id uuid,
  plan_name text,
  emoji text,
  invited_by text,
  photo_path text,
  claims text,
  was_member boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    invite.id, plan.name, plan.emoji, admin.display_name, admin.avatar_path, claimed.display_name,
    exists (
      select 1
      from public.plan_members as member
      where member.plan_id = plan.id and member.user_id = auth.uid()
    ),
    invite.created_at
  from public.plan_member_invites as invite
  join public.plans as plan on plan.id = invite.plan_id
  join public.plan_members as admin on admin.id = invite.created_by_member_id
  left join public.plan_members as claimed
    on claimed.id = invite.claimed_member_id and claimed.status = 'active'
      and claimed.user_id is null
  where invite.person_id = auth.uid() and private.still_stands(invite)
    and not private.has_blocked(auth.uid(), admin.user_id)
  order by invite.created_at desc, invite.id
$$;

-- Returns the Plan when they come in.
create function public.answer_plan_invite(invite_id uuid, accept boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant uuid := auth.uid();
  invite public.plan_member_invites;
  admin public.plan_members;
  claimed public.plan_members;
  place public.plan_members;
begin
  -- First the Plan and then the rest, as everywhere else: two answers at once cannot wait for each other.
  perform 1
    from public.plans as plan
    where plan.id = (
      select sent.plan_id
      from public.plan_member_invites as sent
      where sent.id = answer_plan_invite.invite_id and sent.person_id = me
    )
    for no key update;
  select * into invite
    from public.plan_member_invites as sent
    where sent.id = answer_plan_invite.invite_id and sent.person_id = me;
  select * into admin from public.plan_members as member where member.id = invite.created_by_member_id;
  if invite.id is null or not private.still_stands(invite)
    or private.has_blocked(me, admin.user_id)
  then
    raise exception 'person_invite_not_found';
  end if;

  if not accept then
    update public.plan_member_invites as sent
      set status = 'declined', decided_at = now()
      where sent.id = invite.id;
    perform private.forget_notice('plan_invite', invite.id);
    perform private.tell(array(
      select member.user_id
      from private.reachable_members(invite.plan_id) as member
      where member.role = 'admin'
      union
      select me
    ));
    return null;
  end if;

  select * into place
    from public.plan_members as member
    where member.plan_id = invite.plan_id and member.user_id = me;
  if place.id is null then
    -- If somebody else took that place, or it is gone, they get one of their own.
    select * into claimed
      from public.plan_members as member
      where member.id = invite.claimed_member_id and member.status = 'active'
        and member.user_id is null;
  end if;
  if claimed.id is null then
    perform private.require_room(invite.plan_id);
  end if;

  place := private.seat(invite.plan_id, me, coalesce(place.id, claimed.id));
  update public.join_requests as request
    set status = 'cancelled', decided_at = now()
    where request.plan_id = invite.plan_id and request.user_id = me and request.status = 'pending';
  perform private.log_activity(
    place, 'member.joined', 'member', place.id,
    jsonb_strip_nulls(jsonb_build_object(
      'invited_by', admin.display_name, 'claimed', claimed.display_name
    ))
  );
  perform private.notify(
    admin.user_id, invite.plan_id, 'invite_accepted', invite.id,
    private.notice_facts(invite.plan_id, place.id)
  );
  return invite.plan_id;
end;
$$;

-- ── Profiles and blocking ───────────────────────────────────────────────────────────────────────

-- Whose profile the caller can open. For everybody else, that person does not exist.
create function private.may_see_person(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.are_friends(auth.uid(), person)
    or private.share_a_plan(auth.uid(), person)
    or (private.waiting_request(person, auth.uid())).id is not null
    or exists (
      select 1
      from public.plan_member_invites as invite
      join public.plan_members as admin on admin.id = invite.created_by_member_id
      where invite.person_id = auth.uid() and admin.user_id = person
        and private.still_stands(invite)
    )
$$;

create function public.person_profile(person_id uuid)
returns table (
  name text,
  photo_path text,
  state text,
  request_id uuid,
  takes_requests boolean,
  friends_since timestamptz,
  plans jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    person.display_name, person.avatar_path, private.friend_state(person.id),
    case private.friend_state(person.id)
      when 'received' then (private.waiting_request(person.id, auth.uid())).id
      when 'sent' then (private.waiting_request(auth.uid(), person.id)).id
    end,
    coalesce(
      (
        select settings.takes_requests
        from public.friend_settings as settings
        where settings.person_id = person.id
      ),
      true
    ),
    (
      select friendship.created_at
      from public.friendships as friendship
      where friendship.person_a = least(auth.uid(), person.id)
        and friendship.person_b = greatest(auth.uid(), person.id)
    ),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', plan.id, 'name', plan.name, 'emoji', plan.emoji,
            'is_archived', plan.status = 'archived'
          )
          order by plan.last_activity_at desc, plan.id
        )
        from public.plan_members as mine
        join public.plan_members as theirs on theirs.plan_id = mine.plan_id
        join public.plans as plan on plan.id = mine.plan_id
        where mine.user_id = auth.uid() and mine.status = 'active'
          and theirs.user_id = person.id and theirs.status = 'active' and plan.status <> 'trashed'
      ),
      '[]'
    )
  from public.profiles as person
  where person.id = person_profile.person_id and person.id <> auth.uid()
    and private.may_see_person(person.id)
$$;

create function public.block_person(person_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  other constant uuid := block_person.person_id;
  they_would_notice boolean;
begin
  if other = me or not private.may_see_person(other) then
    raise exception 'person_not_found';
  end if;
  if (select count(*) from public.user_blocks where blocker_id = me) >= 500 then
    raise exception 'too_many_blocks';
  end if;
  perform private.lock_pair(me, other);
  insert into public.user_blocks (blocker_id, blocked_id) values (me, other) on conflict do nothing;
  -- The same signal as when somebody stops being a friend or takes a request back, and only then.
  they_would_notice := private.are_friends(me, other)
    or (private.waiting_request(me, other)).status = 'pending'
    or exists (
      select 1
      from public.plan_member_invites as invite
      join public.plan_members as admin on admin.id = invite.created_by_member_id
      where invite.person_id = other and admin.user_id = me and invite.status = 'pending'
    );
  delete from public.friendships
    where person_a = least(me, other) and person_b = greatest(me, other);

  -- What they sent looks the same to them. What the caller sent is taken back.
  perform private.forget_notice('friend_request', request.id)
    from public.friend_requests as request
    where request.status = 'pending'
      and ((request.from_id = other and request.to_id = me)
        or (request.from_id = me and request.to_id = other));
  update public.friend_requests
    set status = 'ignored', decided_at = now()
    where from_id = other and to_id = me and status = 'pending';
  update public.friend_requests
    set status = 'cancelled', decided_at = now()
    where from_id = me and to_id = other and status in ('pending', 'ignored');
  perform private.forget_notice('plan_invite', invite.id)
    from public.plan_member_invites as invite
    join public.plan_members as admin on admin.id = invite.created_by_member_id
    where invite.status = 'pending'
      and ((invite.person_id = me and admin.user_id = other)
        or (invite.person_id = other and admin.user_id = me));
  update public.plan_member_invites as invite
    set status = 'cancelled', decided_at = now()
    from public.plan_members as admin
    where admin.id = invite.created_by_member_id and admin.user_id = me
      and invite.person_id = other and invite.status = 'pending';
  perform private.tell(case when they_would_notice then array[me, other] else array[me] end);
end;
$$;

-- ── Photos, and what is forgotten ───────────────────────────────────────────────────────────────

-- The same as before, plus whoever invites them to a Plan.
create or replace function private.photos_of_my_friends()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select person.avatar_path
  from public.friendships as friendship
  join public.profiles as person
    on person.id in (friendship.person_a, friendship.person_b) and person.id <> (select auth.uid())
  where (select auth.uid()) in (friendship.person_a, friendship.person_b)
    and person.avatar_path is not null
  union
  select person.avatar_path
  from public.friend_requests as request
  join public.profiles as person on person.id = request.from_id
  where request.to_id = (select auth.uid()) and request.status = 'pending'
    and request.created_at > now() - interval '30 days' and person.avatar_path is not null
  union
  select admin.avatar_path
  from public.plan_member_invites as invite
  join public.plan_members as admin on admin.id = invite.created_by_member_id
  where invite.person_id = (select auth.uid()) and private.still_stands(invite)
    and admin.avatar_path is not null
$$;

-- The same as before, plus requests that nobody answered and invitations that are over.
create or replace function public.run_daily_tasks()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.plans
    where status = 'trashed' and trashed_at <= now() - interval '30 days';
  delete from public.friend_requests where created_at <= now() - interval '30 days';
  delete from public.plan_member_invites where expires_at <= now() - interval '30 days';
  perform private.watch_free_space();
  return private.write_due_expenses();
end;
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.still_stands(public.plan_member_invites),
  private.may_invite(uuid),
  private.seat(uuid, uuid, uuid),
  private.may_see_person(uuid)
from public, anon;

revoke execute on function
  public.people_to_invite(uuid),
  public.invite_person(uuid, uuid, uuid),
  public.cancel_person_invite(uuid, uuid),
  public.my_plan_invites(),
  public.answer_plan_invite(uuid, boolean),
  public.person_profile(uuid),
  public.block_person(uuid)
from public, anon;
grant execute on function
  public.people_to_invite(uuid),
  public.invite_person(uuid, uuid, uuid),
  public.cancel_person_invite(uuid, uuid),
  public.my_plan_invites(),
  public.answer_plan_invite(uuid, boolean),
  public.person_profile(uuid),
  public.block_person(uuid)
to authenticated;
