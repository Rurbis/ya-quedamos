-- Plans, their members and the activity log (SPEC-plans §5). Signed-in people only read these tables:
-- every change goes through the functions of the next migration.

-- One line of text somebody typed: no spaces at the ends or doubled, no control characters and none of
-- the invisible ones. The same rule as profiles_display_name_clean.
create function private.is_clean_line(value text, longest integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select char_length(value) between 1 and longest
    and value !~ '^\s|\s$|\s\s|[\u0001-\u001f\u007f-\u009f\u00ad\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]'
$$;
revoke execute on function private.is_clean_line(text, integer) from public;

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  emoji text not null,
  currency text not null,
  status text not null default 'active',
  -- Nobody else can remove this person from the Plan. Null once they delete their account.
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),

  constraint plans_name_clean check (private.is_clean_line(name, 50)),
  constraint plans_emoji_only check (
    char_length(emoji) between 1 and 12 and emoji !~ '[[:alnum:][:space:][:cntrl:][:punct:]]'
  ),
  -- Mirrors src/lib/plans/currencies.ts.
  constraint plans_currency_known check (
    currency in (
      'MXN', 'USD', 'EUR', 'ARS', 'BOB', 'BRL', 'CAD', 'CLP', 'COP', 'CRC', 'DOP', 'GBP', 'GTQ',
      'HNL', 'JPY', 'NIO', 'PAB', 'PEN', 'PYG', 'UYU', 'VES'
    )
  ),
  constraint plans_status_known check (status in ('active', 'archived'))
);
create index plans_created_by on public.plans (created_by);

create table public.plan_members (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  -- Null: somebody without an account, added by an admin, or whose account was deleted.
  user_id uuid references public.profiles (id) on delete set null,
  -- Name and photo are copies: profiles stays closed to everybody but its owner.
  display_name text not null,
  avatar_path text,
  role text not null default 'member',
  status text not null default 'active',
  -- Order of arrival, from 0. It gives each member their color.
  position integer not null,
  created_at timestamptz not null default now(),

  constraint plan_members_name_clean check (private.is_clean_line(display_name, 40)),
  constraint plan_members_role_known check (role in ('admin', 'member')),
  constraint plan_members_status_known check (status in ('active', 'left', 'removed', 'deleted')),
  constraint plan_members_admin_has_account check (
    role = 'member' or (user_id is not null and status = 'active')
  ),
  constraint plan_members_deleted_has_no_account check (status <> 'deleted' or user_id is null),
  constraint plan_members_photo_has_account check (avatar_path is null or user_id is not null),
  constraint plan_members_once unique (plan_id, user_id),
  constraint plan_members_position unique (plan_id, position),
  -- For the tables that point to a member of the same Plan.
  constraint plan_members_in_plan unique (plan_id, id)
);
create index plan_members_user on public.plan_members (user_id);

create table public.activity_log (
  id bigint generated always as identity primary key,
  plan_id uuid not null references public.plans (id) on delete cascade,
  -- Null: nobody in particular, for example the app itself.
  actor_member_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  changes jsonb not null default '{}',
  created_at timestamptz not null default now(),

  constraint activity_log_actor_in_plan
    foreign key (plan_id, actor_member_id) references public.plan_members (plan_id, id)
);
create index activity_log_newest on public.activity_log (plan_id, id desc);

-- The Plans of whoever asks. Policies cannot read the table they protect, so this reads it as its owner.
create function private.my_plan_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select plan_id
  from public.plan_members
  where user_id = (select auth.uid()) and status = 'active'
$$;
revoke execute on function private.my_plan_ids() from public;
grant execute on function private.my_plan_ids() to authenticated;

revoke all on public.plans, public.plan_members, public.activity_log from anon, authenticated;
grant select on public.plans, public.plan_members, public.activity_log to authenticated;

alter table public.plans enable row level security;
alter table public.plan_members enable row level security;
alter table public.activity_log enable row level security;

create policy "Members read their Plans"
  on public.plans for select to authenticated
  using (id in (select private.my_plan_ids()));

create policy "Members read who is in their Plans"
  on public.plan_members for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

create policy "Members read what happened in their Plans"
  on public.activity_log for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

create trigger plans_touch_updated_at
  before update on public.plans
  for each row execute function private.touch_updated_at();

-- ── Names and photos ────────────────────────────────────────────────────────────────────────────

create function private.copy_profile_to_plans()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.plan_members
    set display_name = new.display_name, avatar_path = new.avatar_path
    where user_id = new.id and new.display_name is not null;
  return null;
end;
$$;

create trigger copy_profile_to_plans
  after update of display_name, avatar_path on public.profiles
  for each row
  when (
    new.display_name is distinct from old.display_name
    or new.avatar_path is distinct from old.avatar_path
  )
  execute function private.copy_profile_to_plans();

create function private.photos_of_my_plans()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select avatar_path
  from public.plan_members
  where avatar_path is not null and plan_id in (select private.my_plan_ids())
$$;
revoke execute on function private.photos_of_my_plans() from public;
grant execute on function private.photos_of_my_plans() to authenticated;

create policy "People see the photos of those in their Plans"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name in (select private.photos_of_my_plans()));
