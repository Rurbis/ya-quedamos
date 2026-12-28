-- Friends (SPEC-friends.md §5). Nobody reads or writes these tables by hand: everything goes through the
-- functions below, which never tell somebody that they were ignored or blocked.

-- One row for each pair, always in the same order.
create table public.friendships (
  person_a uuid not null references public.profiles (id) on delete cascade,
  person_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (person_a, person_b),
  constraint friendships_in_order check (person_a < person_b)
);
create index friendships_other_way on public.friendships (person_b);

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz,

  constraint friend_requests_status_known
    check (status in ('pending', 'accepted', 'ignored', 'cancelled')),
  constraint friend_requests_to_somebody_else check (from_id <> to_id)
);
create unique index friend_requests_one_waiting
  on public.friend_requests (from_id, to_id) where status in ('pending', 'ignored');
create index friend_requests_sent on public.friend_requests (from_id, created_at desc);
create index friend_requests_received on public.friend_requests (to_id) where status = 'pending';

create table public.friend_settings (
  person_id uuid primary key references public.profiles (id) on delete cascade,
  -- What their link and QR code carry. Kept as it is, because they have to show it again; all it opens is
  -- a request that they still have to accept.
  code text not null unique
    default translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/=', '-_'),
  takes_requests boolean not null default true,

  constraint friend_settings_code_shape check (code ~ '^[A-Za-z0-9_-]{22}$')
);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_somebody_else check (blocker_id <> blocked_id)
);
create index user_blocks_other_way on public.user_blocks (blocked_id);

revoke all on public.friendships, public.friend_requests, public.friend_settings, public.user_blocks
  from anon, authenticated;
alter table public.friendships enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friend_settings enable row level security;
alter table public.user_blocks enable row level security;

-- ── Notices ─────────────────────────────────────────────────────────────────────────────────────

alter table public.notifications alter column plan_id drop not null;
alter table public.notifications drop constraint notifications_kind_known;
alter table public.notifications
  add constraint notifications_kind_known check (kind in (
    'expense_added', 'recurring_added', 'join_request', 'join_accepted', 'payment_to_confirm',
    'payment_confirmed', 'payment_rejected', 'debt_reminder', 'friend_request', 'friend_accepted',
    'plan_invite', 'invite_accepted'
  )),
  -- Those between friends are not about any Plan.
  add constraint notifications_about_a_plan
    check ((plan_id is null) = (kind in ('friend_request', 'friend_accepted')));

create or replace function private.notification_group(kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when kind in ('expense_added', 'recurring_added') then 'expenses'
    when kind in ('payment_to_confirm', 'payment_confirmed', 'payment_rejected') then 'payments'
    when kind = 'debt_reminder' then 'reminders'
    when kind in (
      'join_request', 'join_accepted', 'friend_request', 'friend_accepted', 'plan_invite',
      'invite_accepted'
    ) then 'requests'
  end
$$;

-- When what a notice asks was answered or taken back, the notice goes with it.
create function private.forget_notice(kind text, entity uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.notifications as notice
  where notice.kind = forget_notice.kind and notice.entity_id = entity
$$;
create index notifications_about on public.notifications (entity_id);

-- When a request goes away, such as with the account of whoever sent it, so do its notices, which say
-- their name.
create function private.forget_notices_of_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications where entity_id = old.id;
  return null;
end;
$$;

create trigger forget_its_notices
  after delete on public.friend_requests
  for each row execute function private.forget_notices_of_row();

-- ── What two people are to each other ───────────────────────────────────────────────────────────

create function private.are_friends(one uuid, other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.friendships
    where person_a = least(one, other) and person_b = greatest(one, other)
  )
$$;

create function private.share_a_plan(one uuid, other uuid)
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
    where mine.user_id = one and mine.status = 'active'
      and theirs.user_id = other and theirs.status = 'active'
      and plan.status <> 'trashed'
  )
$$;

create function private.has_blocked(blocker uuid, blocked uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks where blocker_id = blocker and blocked_id = blocked
  )
$$;

-- A request waits 30 days. An ignored one does too, so whoever sent it sees no difference.
create function private.waiting_request(sender uuid, receiver uuid)
returns public.friend_requests
language sql
stable
security definer
set search_path = ''
as $$
  select *
  from public.friend_requests
  where from_id = sender and to_id = receiver and status in ('pending', 'ignored')
    and created_at > now() - interval '30 days'
$$;

-- What the caller sees of it: 'friends', 'blocked' (by them), 'received', 'sent' or 'none'.
create function private.friend_state(other uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when private.has_blocked(auth.uid(), other) then 'blocked'
    when private.are_friends(auth.uid(), other) then 'friends'
    when (private.waiting_request(other, auth.uid())).status = 'pending' then 'received'
    when (private.waiting_request(auth.uid(), other)).id is not null then 'sent'
    else 'none'
  end
$$;

-- Only one change at a time between two people, whoever starts it.
create function private.lock_pair(one uuid, other uuid)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(
    hashtextextended('friends:' || least(one, other)::text || greatest(one, other)::text, 0)
  )
$$;

create function private.require_room_for_friends(person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.friendships where person_a = person or person_b = person
  ) >= 500 then
    raise exception 'too_many_friends';
  end if;
end;
$$;

create function private.accept_friend(request public.friend_requests)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_room_for_friends(request.from_id);
  perform private.require_room_for_friends(request.to_id);
  update public.friend_requests
    set status = 'accepted', decided_at = now()
    where id = request.id;
  insert into public.friendships (person_a, person_b)
    values (least(request.from_id, request.to_id), greatest(request.from_id, request.to_id))
    on conflict do nothing;
  perform private.forget_notice('friend_request', request.id);
  perform private.notify(
    request.from_id, null, 'friend_accepted', request.id,
    jsonb_build_object(
      'actor', (select display_name from public.profiles where id = request.to_id)
    )
  );
  perform private.tell(array[request.from_id, request.to_id]);
end;
$$;

-- Sends a request to somebody the caller may ask, and says what they are to each other after it.
create function private.ask_friend(other uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  my_name constant text := (select display_name from public.profiles where id = me);
  is_blocked constant boolean := private.has_blocked(other, me);
  request public.friend_requests;
begin
  if other = me then
    raise exception 'that_is_you';
  end if;
  if my_name is null then
    raise exception 'profile_incomplete';
  end if;
  perform private.lock_pair(me, other);
  if private.has_blocked(me, other) then
    raise exception 'person_blocked';
  end if;
  if private.are_friends(me, other) then
    return 'friends';
  end if;

  -- They had asked first: both want it.
  request := private.waiting_request(other, me);
  if request.id is not null then
    perform private.accept_friend(request);
    return 'friends';
  end if;
  if (private.waiting_request(me, other)).id is not null then
    return 'sent';
  end if;

  if exists (
    select 1 from public.friend_settings where person_id = other and not takes_requests
  ) then
    raise exception 'takes_no_requests';
  end if;
  -- Asking and taking it back over and over would be a way to bother somebody.
  if (
    select count(*)
    from public.friend_requests
    where from_id = me and to_id = other and status = 'cancelled'
      and created_at > now() - interval '1 day'
  ) >= 3 then
    raise exception 'friend_asked_too_often';
  end if;
  if (
    select count(*)
    from public.friend_requests
    where from_id = me and created_at > now() - interval '1 day'
  ) >= 20 or (
    select count(*)
    from public.friend_requests
    where from_id = me and status in ('pending', 'ignored')
      and created_at > now() - interval '30 days'
  ) >= 100 then
    raise exception 'too_many_friend_requests';
  end if;
  perform private.require_room_for_friends(me);

  delete from public.friend_requests
    where from_id = me and to_id = other and status in ('pending', 'ignored');
  insert into public.friend_requests (from_id, to_id, status, decided_at)
    values (
      me, other,
      case when is_blocked then 'ignored' else 'pending' end,
      case when is_blocked then now() end
    )
    returning * into request;
  if not is_blocked then
    perform private.notify(
      other, null, 'friend_request', request.id, jsonb_build_object('actor', my_name)
    );
    perform private.tell(array[other]);
  end if;
  perform private.tell(array[me]);
  return 'sent';
end;
$$;

-- ── Friends and requests ────────────────────────────────────────────────────────────────────────

create function public.my_friends()
returns table (id uuid, name text, photo_path text, friends_since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select person.id, person.display_name, person.avatar_path, friendship.created_at
  from public.friendships as friendship
  join public.profiles as person
    on person.id = case
      when friendship.person_a = auth.uid() then friendship.person_b
      else friendship.person_a
    end
  where auth.uid() in (friendship.person_a, friendship.person_b)
  order by lower(person.display_name), person.id
$$;

create function public.my_friend_requests()
returns table (
  id uuid,
  is_mine boolean,
  person_id uuid,
  name text,
  photo_path text,
  plans_in_common integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    request.id, request.from_id = auth.uid(), person.id, person.display_name,
    -- Whoever gets a request sees the photo of who sends it. The other way, only if they share a Plan.
    case
      when request.to_id = auth.uid() or private.share_a_plan(auth.uid(), person.id)
        then person.avatar_path
    end,
    (
      select count(*)::integer
      from public.plan_members as mine
      join public.plan_members as theirs on theirs.plan_id = mine.plan_id
      join public.plans as plan on plan.id = mine.plan_id
      where mine.user_id = auth.uid() and mine.status = 'active'
        and theirs.user_id = person.id and theirs.status = 'active' and plan.status <> 'trashed'
    ),
    request.created_at
  from public.friend_requests as request
  join public.profiles as person
    on person.id = case
      when request.from_id = auth.uid() then request.to_id
      else request.from_id
    end
  where request.created_at > now() - interval '30 days'
    and (
      (request.to_id = auth.uid() and request.status = 'pending')
      or (request.from_id = auth.uid() and request.status in ('pending', 'ignored'))
    )
  order by request.created_at desc, request.id
$$;

create function public.ask_to_be_friends(person_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.share_a_plan(auth.uid(), person_id)
    and (private.waiting_request(person_id, auth.uid())).id is null
  then
    raise exception 'person_not_found';
  end if;
  return private.ask_friend(person_id);
end;
$$;

create function public.answer_friend_request(request_id uuid, accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  request public.friend_requests;
begin
  select * into request from public.friend_requests where id = request_id and to_id = me;
  perform private.lock_pair(me, request.from_id);
  request := private.waiting_request(request.from_id, me);
  if request.id is null or request.id <> request_id or request.status <> 'pending' then
    raise exception 'friend_request_not_found';
  end if;

  if accept then
    perform private.accept_friend(request);
  else
    update public.friend_requests
      set status = 'ignored', decided_at = now()
      where id = request.id;
    perform private.forget_notice('friend_request', request.id);
    perform private.tell(array[me]);
  end if;
end;
$$;

create function public.cancel_friend_request(request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  request public.friend_requests;
  was text;
begin
  select * into request from public.friend_requests where id = request_id and from_id = me;
  perform private.lock_pair(me, request.to_id);
  select status into was from public.friend_requests where id = request.id;
  if was is null or was not in ('pending', 'ignored') then
    raise exception 'friend_request_not_found';
  end if;
  update public.friend_requests
    set status = 'cancelled', decided_at = now()
    where id = request.id;
  perform private.forget_notice('friend_request', request.id);
  perform private.tell(case when was = 'pending' then array[me, request.to_id] else array[me] end);
end;
$$;

create function public.remove_friend(person_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  perform private.lock_pair(me, person_id);
  delete from public.friendships
    where person_a = least(me, person_id) and person_b = greatest(me, person_id);
  if found then
    perform private.tell(array[me, person_id]);
  end if;
end;
$$;

-- ── Their own link ──────────────────────────────────────────────────────────────────────────────

create function public.my_friend_settings()
returns table (code text, takes_requests boolean)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  insert into public.friend_settings (person_id) values (auth.uid()) on conflict do nothing;
  return query
    select settings.code, settings.takes_requests
    from public.friend_settings as settings
    where settings.person_id = auth.uid();
end;
$$;

-- The link they had stops working.
create function public.renew_friend_code()
returns text
language sql
security definer
set search_path = ''
as $$
  insert into public.friend_settings (person_id) values (auth.uid())
    on conflict (person_id) do update set code = excluded.code
    returning code
$$;

create function public.set_takes_requests(takes boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.friend_settings (person_id, takes_requests) values (auth.uid(), takes)
    on conflict (person_id) do update set takes_requests = excluded.takes_requests
$$;

-- Whose link it is. Null when it opens nothing: always the same, whatever the reason.
create function private.owner_of_code(friend_code text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select settings.person_id
  from public.friend_settings as settings
  where settings.code = friend_code
    and not private.has_blocked(settings.person_id, auth.uid())
    and (
      settings.takes_requests
      or settings.person_id = auth.uid()
      or private.are_friends(settings.person_id, auth.uid())
    )
$$;

create function public.open_friend_code(friend_code text)
returns table (name text, photo_path text, state text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    person.display_name,
    case
      when person.id = auth.uid() or private.are_friends(auth.uid(), person.id)
        or private.share_a_plan(auth.uid(), person.id)
        then person.avatar_path
    end,
    case when person.id = auth.uid() then 'self' else private.friend_state(person.id) end
  from public.profiles as person
  where person.id = private.owner_of_code(friend_code)
$$;

-- False when the link does not work.
create function public.ask_by_friend_code(friend_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner constant uuid := private.owner_of_code(friend_code);
begin
  if owner is null then
    return false;
  end if;
  perform private.ask_friend(owner);
  return true;
end;
$$;

-- ── Blocking ────────────────────────────────────────────────────────────────────────────────────

create function public.my_blocks()
returns table (id uuid, name text, blocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select person.id, person.display_name, block.created_at
  from public.user_blocks as block
  join public.profiles as person on person.id = block.blocked_id
  where block.blocker_id = auth.uid()
  order by block.created_at desc, person.id
$$;

create function public.unblock_person(person_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = person_id;
  perform private.tell(array[auth.uid()]);
end;
$$;

-- ── Photos ──────────────────────────────────────────────────────────────────────────────────────

-- Besides those of the Plans they share: friends, and who wants to be one.
create function private.photos_of_my_friends()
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
$$;

create policy "People see the photos of their friends"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name in (select private.photos_of_my_friends()));

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.forget_notice(text, uuid),
  private.forget_notices_of_row(),
  private.are_friends(uuid, uuid),
  private.share_a_plan(uuid, uuid),
  private.has_blocked(uuid, uuid),
  private.waiting_request(uuid, uuid),
  private.friend_state(uuid),
  private.lock_pair(uuid, uuid),
  private.require_room_for_friends(uuid),
  private.accept_friend(public.friend_requests),
  private.ask_friend(uuid),
  private.owner_of_code(text),
  private.photos_of_my_friends()
from public, anon;
grant execute on function private.photos_of_my_friends() to authenticated;

revoke execute on function
  public.my_friends(),
  public.my_friend_requests(),
  public.ask_to_be_friends(uuid),
  public.answer_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid),
  public.remove_friend(uuid),
  public.my_friend_settings(),
  public.renew_friend_code(),
  public.set_takes_requests(boolean),
  public.open_friend_code(text),
  public.ask_by_friend_code(text),
  public.my_blocks(),
  public.unblock_person(uuid)
from public, anon;
grant execute on function
  public.my_friends(),
  public.my_friend_requests(),
  public.ask_to_be_friends(uuid),
  public.answer_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid),
  public.remove_friend(uuid),
  public.my_friend_settings(),
  public.renew_friend_code(),
  public.set_takes_requests(boolean),
  public.open_friend_code(text),
  public.ask_by_friend_code(text),
  public.my_blocks(),
  public.unblock_person(uuid)
to authenticated;
