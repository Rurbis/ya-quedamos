-- One row per account (SPEC-identity §6). The email stays in auth.users.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Null until the person says what friends call them: that is how the app knows to ask.
  display_name text,
  avatar_path text,
  theme text not null default 'system',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_display_name_length check (char_length(display_name) between 1 and 40),
  -- No spaces at the ends or doubled, no control characters, and none of the invisible ones that can
  -- make a name look empty or like someone else's. Mirrors src/lib/profile/display-name.ts.
  constraint profiles_display_name_clean check (
    display_name !~ '^\s|\s$|\s\s|[\u0001-\u001f\u007f-\u009f\u00ad\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]'
  ),
  -- A profile can only point at a photo in its own folder.
  constraint profiles_avatar_path_own check (
    avatar_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$')
  ),
  constraint profiles_theme_known check (theme in ('system', 'light', 'dark'))
);

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- Only these columns: id and the dates are out of reach even for their owner.
grant update (display_name, avatar_path, theme) on public.profiles to authenticated;

alter table public.profiles enable row level security;

create policy "People read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "People change their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function private.touch_updated_at();

-- If this failed, nobody could sign up: it inserts only the id, which cannot break any rule above.
create function private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger create_profile_after_sign_up
  after insert on auth.users
  for each row execute function private.create_profile();

-- Accounts created before this table existed.
insert into public.profiles (id) select id from auth.users;
