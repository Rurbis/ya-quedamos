-- Invitations to a Plan (SPEC-invitations §5). Nobody reads or writes these tables by hand, not even the
-- members of the Plan: everything goes through the functions below.

create table public.plan_invites (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  -- The token itself is never stored: whoever read this table could not use it to get in.
  token_hash bytea not null unique,
  created_by_member_id uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,

  constraint plan_invites_hash_length check (octet_length(token_hash) = 32),
  constraint plan_invites_creator_in_plan
    foreign key (plan_id, created_by_member_id) references public.plan_members (plan_id, id),
  constraint plan_invites_in_plan unique (plan_id, id)
);

create table public.join_requests (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  invite_id uuid not null,
  status text not null default 'pending',
  -- The place they got in the Plan.
  member_id uuid,
  decided_by_member_id uuid,
  created_at timestamptz not null default now(),
  decided_at timestamptz,

  constraint join_requests_status_known
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  constraint join_requests_approved_has_place check ((status = 'approved') = (member_id is not null)),
  constraint join_requests_invite_in_plan
    foreign key (plan_id, invite_id) references public.plan_invites (plan_id, id),
  constraint join_requests_member_in_plan
    foreign key (plan_id, member_id) references public.plan_members (plan_id, id),
  constraint join_requests_decider_in_plan
    foreign key (plan_id, decided_by_member_id) references public.plan_members (plan_id, id)
);
create unique index join_requests_one_pending
  on public.join_requests (plan_id, user_id) where status = 'pending';
create index join_requests_user on public.join_requests (user_id);
create index join_requests_invite on public.join_requests (invite_id);

-- Links that did not work, to stop whoever tries them by the dozen. Opening the same one again, as
-- happens with a link that expired, counts once.
create table private.invite_misses (
  user_id uuid not null references public.profiles (id) on delete cascade,
  token_hash bytea not null,
  missed_at timestamptz not null default now(),
  primary key (user_id, token_hash)
);

revoke all on public.plan_invites, public.join_requests, private.invite_misses
  from anon, authenticated;
alter table public.plan_invites enable row level security;
alter table public.join_requests enable row level security;
alter table private.invite_misses enable row level security;

-- ── The links ───────────────────────────────────────────────────────────────────────────────────

-- A link works until it expires or is revoked, while its Plan is open and whoever made it is still in.
create function private.is_usable(invite public.plan_invites)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select invite.revoked_at is null and invite.expires_at > now()
    and exists (
      select 1
      from public.plans as plan
      join public.plan_members as creator on creator.plan_id = plan.id
      where plan.id = invite.plan_id and plan.status = 'active'
        and creator.id = invite.created_by_member_id and creator.status = 'active'
    )
$$;

-- Returns the token: the only time anybody sees it.
create function public.create_invite(plan_id uuid, days integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  -- 43 characters that fit in an address without escaping.
  token constant text :=
    translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  new_invite uuid;
begin
  if days is null or days not in (1, 7, 30) then
    raise exception 'invite_duration_unknown';
  end if;
  if (
    select count(*)
    from public.plan_invites as invite
    where invite.plan_id = me.plan_id and private.is_usable(invite)
  ) >= 10 then
    raise exception 'too_many_invites';
  end if;

  insert into public.plan_invites (plan_id, token_hash, created_by_member_id, expires_at)
    values (
      me.plan_id, sha256(convert_to(token, 'UTF8')), me.id, now() + make_interval(days => days)
    )
    returning id into new_invite;
  perform private.log_activity(
    me, 'invite.created', 'invite', new_invite, jsonb_build_object('days', days)
  );
  return token;
end;
$$;

-- The links that still work, the newest first.
create function public.list_invites(plan_id uuid)
returns table (id uuid, created_by text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant public.plan_members :=
    private.enter_plan(list_invites.plan_id, needs_admin => true, needs_active => false);
begin
  return query
    select invite.id, creator.display_name, invite.expires_at
    from public.plan_invites as invite
    join public.plan_members as creator on creator.id = invite.created_by_member_id
    where invite.plan_id = me.plan_id and private.is_usable(invite)
    order by invite.created_at desc, invite.id;
end;
$$;

create function public.revoke_invite(plan_id uuid, invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
begin
  update public.plan_invites as invite
    set revoked_at = now()
    where invite.id = revoke_invite.invite_id and invite.plan_id = me.plan_id
      and invite.revoked_at is null;
  if found then
    perform private.log_activity(me, 'invite.revoked', 'invite', invite_id);
  end if;
end;
$$;

-- ── Whoever has the link ────────────────────────────────────────────────────────────────────────

/*
 * The link that a token opens, or nothing. A wrong one is written down, so it must not raise: that would
 * undo the note. Every reason why a link does not work looks the same from outside.
 */
create function private.find_invite(token text)
returns public.plan_invites
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  hash constant bytea := sha256(convert_to(coalesce(token, ''), 'UTF8'));
  invite public.plan_invites;
begin
  if (
    select count(*)
    from private.invite_misses
    where user_id = me and missed_at > now() - interval '1 hour'
  ) >= 20 then
    raise exception 'too_many_attempts';
  end if;

  select * into invite
    from public.plan_invites
    where token_hash = hash;
  if invite.id is not null and private.is_usable(invite) then
    return invite;
  end if;

  delete from private.invite_misses
    where user_id = me and missed_at <= now() - interval '1 hour';
  insert into private.invite_misses (user_id, token_hash) values (me, hash)
    on conflict (user_id, token_hash) do update set missed_at = now();
  return null;
end;
$$;

-- What somebody sees before asking: no amounts, no members. No rows when the link does not work.
-- plan_id only comes for those who are already in.
create function public.open_invite(token text)
returns table (state text, plan_id uuid, plan_name text, emoji text, invited_by text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  invite constant public.plan_invites := private.find_invite(token);
  is_member boolean;
begin
  if invite.id is null then
    return;
  end if;
  is_member := exists (
    select 1
    from public.plan_members as member
    where member.plan_id = invite.plan_id and member.user_id = auth.uid()
      and member.status = 'active'
  );
  return query
    select
      case
        when is_member then 'member'
        else coalesce(
          (
            select request.status
            from public.join_requests as request
            where request.plan_id = invite.plan_id and request.user_id = auth.uid()
              and (
                request.status = 'pending'
                or (request.status = 'rejected' and request.invite_id = invite.id)
              )
            order by request.status -- 'pending' sorts before 'rejected'
            limit 1
          ),
          'open'
        )
      end,
      case when is_member then plan.id end,
      plan.name, plan.emoji, creator.display_name
    from public.plans as plan
    join public.plan_members as creator on creator.id = invite.created_by_member_id
    where plan.id = invite.plan_id;
end;
$$;

-- Returns false when the link does not work. Asking twice is the same as asking once.
create function public.request_to_join(token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  invite constant public.plan_invites := private.find_invite(token);
begin
  if invite.id is null then
    return false;
  end if;
  if not exists (select 1 from public.profiles where id = me and display_name is not null) then
    raise exception 'profile_incomplete';
  end if;

  -- One at a time per Plan, so the checks stay true until the request is in.
  perform 1 from public.plans where id = invite.plan_id for no key update;
  if exists (
    select 1
    from public.plan_members
    where plan_id = invite.plan_id and user_id = me and status = 'active'
  ) or exists (
    select 1
    from public.join_requests
    where plan_id = invite.plan_id and user_id = me and status = 'pending'
  ) then
    return true;
  end if;
  if exists (
    select 1 from public.join_requests where invite_id = invite.id and user_id = me and status = 'rejected'
  ) then
    raise exception 'request_rejected';
  end if;
  if (
    select count(*)
    from public.join_requests
    where plan_id = invite.plan_id and status = 'pending'
  ) >= 50 then
    raise exception 'too_many_requests';
  end if;

  insert into public.join_requests (plan_id, user_id, invite_id) values (invite.plan_id, me, invite.id);
  return true;
end;
$$;

create function public.my_join_requests()
returns table (id uuid, plan_name text, emoji text, requested_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select request.id, plan.name, plan.emoji, request.created_at
  from public.join_requests as request
  join public.plans as plan on plan.id = request.plan_id
  where request.user_id = (select auth.uid()) and request.status = 'pending'
  order by request.created_at desc, request.id
$$;

-- Cancelling one that was already decided changes nothing.
create function public.cancel_join_request(request_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.join_requests
    set status = 'cancelled', decided_at = now()
    where id = request_id and user_id = auth.uid() and status = 'pending'
$$;

-- ── The admins decide ───────────────────────────────────────────────────────────────────────────

create function private.find_request(plan uuid, request uuid)
returns public.join_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_request public.join_requests;
begin
  -- The Plan is locked, but the person could be cancelling right now.
  select * into found_request
    from public.join_requests
    where plan_id = plan and id = request and status = 'pending'
    for update;
  if found_request.id is null then
    raise exception 'request_not_found';
  end if;
  return found_request;
end;
$$;

/*
 * Lets somebody in. With claimed_member_id they take the place of a member without an account ("it is
 * Tío Juan"): same color, same expenses, same balance. Whoever was in the Plan before gets their own
 * place back.
 */
create function public.approve_join_request(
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
  person public.profiles;
  place public.plan_members;
  changes jsonb := '{}';
begin
  select * into person from public.profiles where id = request.user_id;
  select * into place
    from public.plan_members as member
    where member.plan_id = me.plan_id and member.user_id = person.id;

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

  if place.id is null then
    insert into public.plan_members (plan_id, user_id, display_name, avatar_path, position)
      values (
        me.plan_id, person.id, person.display_name, person.avatar_path,
        private.next_position(me.plan_id)
      )
      returning * into place;
  else
    update public.plan_members
      set user_id = person.id, display_name = person.display_name,
          avatar_path = person.avatar_path, status = 'active'
      where id = place.id;
  end if;

  update public.join_requests
    set status = 'approved', member_id = place.id, decided_by_member_id = me.id, decided_at = now()
    where id = request.id;
  perform private.log_activity(me, 'member.joined', 'member', place.id, changes);
end;
$$;

create function public.reject_join_request(plan_id uuid, request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  request constant public.join_requests := private.find_request(me.plan_id, request_id);
begin
  update public.join_requests
    set status = 'rejected', decided_by_member_id = me.id, decided_at = now()
    where id = request.id;
end;
$$;

-- Who is waiting to get into an open Plan.
create function private.waiting_for(plan uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', request.id,
        'name', person.display_name,
        'photo', person.avatar_path,
        'was_member', exists (
          select 1
          from public.plan_members as member
          where member.plan_id = plan and member.user_id = person.id
        )
      )
      order by request.created_at, request.id
    ),
    '[]'
  )
  from public.join_requests as request
  join public.profiles as person on person.id = request.user_id
  where request.plan_id = plan and request.status = 'pending'
$$;

-- The same as before, plus who is waiting to get in, which only admins see.
drop function public.my_plans(uuid);
create function public.my_plans(only_plan uuid default null)
returns table (
  id uuid,
  name text,
  emoji text,
  currency text,
  status text,
  created_by uuid,
  has_movements boolean,
  last_activity_at timestamptz,
  my_member_id uuid,
  members jsonb,
  join_requests jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    plan.id, plan.name, plan.emoji, plan.currency, plan.status, plan.created_by,
    private.has_movements(plan.id), plan.last_activity_at, me.id, everybody.members,
    case when me.role = 'admin' and plan.status = 'active' then private.waiting_for(plan.id)
      else '[]' end
  from public.plan_members as me
  join public.plans as plan on plan.id = me.plan_id
  cross join lateral (
    select jsonb_agg(
      jsonb_build_object(
        'id', member.id,
        'user_id', member.user_id,
        'name', member.display_name,
        'photo', member.avatar_path,
        'role', member.role,
        'status', member.status,
        'position', member.position,
        'balance_minor', balance.balance_minor
      )
      order by member.position
    ) as members
    from private.member_balances(plan.id) as balance
    join public.plan_members as member on member.id = balance.member_id
  ) as everybody
  where me.user_id = (select auth.uid()) and me.status = 'active'
    and (only_plan is null or plan.id = only_plan)
  order by plan.status = 'archived', plan.last_activity_at desc, plan.id
$$;

-- An admin also sees the photo of whoever is asking to get in.
create or replace function private.photos_of_my_plans()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select avatar_path
  from public.plan_members
  where avatar_path is not null and plan_id in (select private.my_plan_ids())
  union
  select person.avatar_path
  from public.plan_members as me
  join public.join_requests as request on request.plan_id = me.plan_id and request.status = 'pending'
  join public.profiles as person on person.id = request.user_id
  where me.user_id = (select auth.uid()) and me.status = 'active' and me.role = 'admin'
    and person.avatar_path is not null
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.is_usable(public.plan_invites),
  private.find_invite(text),
  private.find_request(uuid, uuid),
  private.waiting_for(uuid)
from public, anon;
revoke execute on function
  public.create_invite(uuid, integer),
  public.list_invites(uuid),
  public.revoke_invite(uuid, uuid),
  public.open_invite(text),
  public.request_to_join(text),
  public.my_join_requests(),
  public.cancel_join_request(uuid),
  public.approve_join_request(uuid, uuid, uuid),
  public.reject_join_request(uuid, uuid),
  public.my_plans(uuid)
from public, anon;
grant execute on function
  public.create_invite(uuid, integer),
  public.list_invites(uuid),
  public.revoke_invite(uuid, uuid),
  public.open_invite(text),
  public.request_to_join(text),
  public.my_join_requests(),
  public.cancel_join_request(uuid),
  public.approve_join_request(uuid, uuid, uuid),
  public.reject_join_request(uuid, uuid),
  public.my_plans(uuid)
to authenticated;
