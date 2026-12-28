-- Telling the links of a Plan apart, and how many people each one lets in (SPEC-invitations §3).

alter table public.plan_invites
  add column name text,
  -- How the token ends, to recognize the link in a chat. The other 37 characters are 222 random bits, so
  -- it does not help anybody guess it. Null in the links from before.
  add column ending text,
  -- How many people it can let in. Null: any number.
  add column max_people integer,
  add constraint plan_invites_name_clean check (private.is_clean_line(name, 40)),
  add constraint plan_invites_ending_length check (char_length(ending) = 6),
  add constraint plan_invites_max_people_fits check (max_people between 1 and 50);

-- Who came in with a link. Those who were turned away or changed their mind do not use it up.
create function private.people_let_in(invite public.plan_invites)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct request.user_id)::integer
  from public.join_requests as request
  where request.invite_id = invite.id and request.status = 'approved'
$$;

create function private.is_full(invite public.plan_invites)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select invite.max_people is not null and private.people_let_in(invite) >= invite.max_people
$$;

-- ── Making and listing them ─────────────────────────────────────────────────────────────────────

-- Returns the token: the only time anybody sees all of it.
drop function public.create_invite(uuid, integer);
create function public.create_invite(
  plan_id uuid,
  days integer,
  name text default null,
  max_people integer default null
)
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
  if max_people not between 1 and 50 then
    raise exception 'invite_limit_out_of_range';
  end if;
  if (
    select count(*)
    from public.plan_invites as invite
    where invite.plan_id = me.plan_id and private.is_usable(invite) and not private.is_full(invite)
  ) >= 10 then
    raise exception 'too_many_invites';
  end if;

  insert into public.plan_invites (
    plan_id, token_hash, created_by_member_id, expires_at, name, ending, max_people
  )
    values (
      me.plan_id, sha256(convert_to(token, 'UTF8')), me.id, now() + make_interval(days => days),
      create_invite.name, right(token, 6), create_invite.max_people
    )
    returning id into new_invite;
  perform private.log_activity(
    me, 'invite.created', 'invite', new_invite,
    jsonb_strip_nulls(jsonb_build_object('days', days, 'name', name, 'max_people', max_people))
  );
  return token;
end;
$$;

-- The links that somebody new can still use, the newest first.
drop function public.list_invites(uuid);
create function public.list_invites(plan_id uuid)
returns table (
  id uuid,
  name text,
  ending text,
  creator_id uuid,
  created_by text,
  created_at timestamptz,
  expires_at timestamptz,
  people integer,
  max_people integer
)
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
    select
      invite.id, invite.name, invite.ending, creator.id, creator.display_name, invite.created_at,
      invite.expires_at, private.people_let_in(invite), invite.max_people
    from public.plan_invites as invite
    join public.plan_members as creator on creator.id = invite.created_by_member_id
    where invite.plan_id = me.plan_id and private.is_usable(invite) and not private.is_full(invite)
    order by invite.created_at desc, invite.id;
end;
$$;

-- The same as before, and the history says which one it was.
create or replace function public.revoke_invite(plan_id uuid, invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  invite_name text;
begin
  update public.plan_invites as invite
    set revoked_at = now()
    where invite.id = revoke_invite.invite_id and invite.plan_id = me.plan_id
      and invite.revoked_at is null
    returning invite.name into invite_name;
  if found then
    perform private.log_activity(
      me, 'invite.revoked', 'invite', invite_id,
      jsonb_strip_nulls(jsonb_build_object('name', invite_name))
    );
  end if;
end;
$$;

-- ── Whoever has the link ────────────────────────────────────────────────────────────────────────

/*
 * The same as before, but a link that is full opens nothing for somebody new. Whoever it already let in
 * finds the Plan with it, and whoever is still waiting finds their request: the message with the link stays
 * in their chat.
 */
create or replace function private.find_invite(token text)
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
  if invite.id is not null and private.is_usable(invite) and (
    not private.is_full(invite)
    or exists (
      select 1
      from public.plan_members
      where plan_id = invite.plan_id and user_id = me and status = 'active'
    )
    or exists (
      select 1
      from public.join_requests
      where plan_id = invite.plan_id and user_id = me
        and (status = 'pending' or (status = 'rejected' and invite_id = invite.id))
    )
  ) then
    return invite;
  end if;

  delete from private.invite_misses
    where user_id = me and missed_at <= now() - interval '1 hour';
  insert into private.invite_misses (user_id, token_hash) values (me, hash)
    on conflict (user_id, token_hash) do update set missed_at = now();
  return null;
end;
$$;

-- ── The admins decide ───────────────────────────────────────────────────────────────────────────

-- The same as before, plus the link that each person used.
create or replace function private.waiting_for(plan uuid)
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
        ),
        'link', jsonb_build_object(
          'name', invite.name,
          'ending', invite.ending,
          'max_people', invite.max_people,
          'is_full', private.is_full(invite)
        )
      )
      order by request.created_at, request.id
    ),
    '[]'
  )
  from public.join_requests as request
  join public.profiles as person on person.id = request.user_id
  join public.plan_invites as invite on invite.id = request.invite_id
  where request.plan_id = plan and request.status = 'pending'
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.people_let_in(public.plan_invites),
  private.is_full(public.plan_invites)
from public, anon;
revoke execute on function
  public.create_invite(uuid, integer, text, integer),
  public.list_invites(uuid)
from public, anon;
grant execute on function
  public.create_invite(uuid, integer, text, integer),
  public.list_invites(uuid)
to authenticated;
