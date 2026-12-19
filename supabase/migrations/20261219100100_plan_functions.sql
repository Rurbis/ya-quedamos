-- Everything that changes a Plan (SPEC-plans §5). Each function raises one short code that the app puts
-- into words (src/lib/errors/describe-error.ts).

-- What each member is owed (positive) or owes (negative). The ledger module gives it real numbers.
create function private.member_balances(plan uuid)
returns table (member_id uuid, balance_minor bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select id, 0::bigint from public.plan_members where plan_id = plan
$$;

-- Whether the Plan has expenses or payments that would be lost. The ledger module answers for real.
create function private.has_movements(plan uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select false
$$;

/*
 * The first step of every change: who is calling, and whether they may. It locks the Plan, so two
 * changes to the same Plan happen one after the other and the checks that follow stay true.
 * A Plan that does not exist and one of other people give the same answer.
 */
create function private.enter_plan(
  plan uuid,
  needs_admin boolean default false,
  needs_active boolean default true
)
returns public.plan_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  plan_status text;
  caller public.plan_members;
begin
  select status into plan_status from public.plans where id = plan for no key update;
  select * into caller
    from public.plan_members
    where plan_id = plan and user_id = auth.uid() and status = 'active';

  if caller.id is null then
    raise exception 'plan_not_found';
  end if;
  if needs_admin and caller.role <> 'admin' then
    raise exception 'admin_only';
  end if;
  if needs_active and plan_status <> 'active' then
    raise exception 'plan_archived';
  end if;
  return caller;
end;
$$;

create function private.log_activity(
  actor public.plan_members,
  action text,
  entity_type text,
  entity_id uuid,
  changes jsonb default '{}'
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.activity_log (plan_id, actor_member_id, action, entity_type, entity_id, changes)
  values (actor.plan_id, actor.id, action, entity_type, entity_id, changes);
  update public.plans set last_activity_at = now() where id = actor.plan_id;
$$;

create function private.require_room(plan uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.plan_members where plan_id = plan and status = 'active') >= 50 then
    raise exception 'plan_full';
  end if;
end;
$$;

create function private.next_position(plan uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(position) + 1, 0) from public.plan_members where plan_id = plan
$$;

create function private.is_last_admin(member public.plan_members)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select member.role = 'admin' and not exists (
    select 1
    from public.plan_members
    where plan_id = member.plan_id and role = 'admin' and id <> member.id
  )
$$;

-- An active member of the caller's Plan.
create function private.find_member(plan uuid, member uuid)
returns public.plan_members
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  found_member public.plan_members;
begin
  select * into found_member
    from public.plan_members
    where plan_id = plan and id = member and status = 'active';
  if found_member.id is null then
    raise exception 'member_not_found';
  end if;
  return found_member;
end;
$$;

create function private.require_zero_balance(member public.plan_members)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from private.member_balances(member.plan_id) as balance
    where balance.member_id = member.id and balance.balance_minor <> 0
  ) then
    raise exception 'balance_not_zero';
  end if;
end;
$$;

-- ── The Plan ────────────────────────────────────────────────────────────────────────────────────

create function public.create_plan(name text, emoji text, currency text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.profiles;
  new_plan uuid;
  creator public.plan_members;
begin
  -- Locking the profile makes the daily limit hold with several requests at once.
  select * into me from public.profiles as profile where profile.id = auth.uid() for no key update;
  if me.display_name is null then
    raise exception 'profile_incomplete';
  end if;
  if (
    select count(*)
    from public.plans as plan
    where plan.created_by = me.id and plan.created_at > now() - interval '1 day'
  ) >= 20 then
    raise exception 'too_many_plans';
  end if;

  insert into public.plans (name, emoji, currency, created_by)
    values (create_plan.name, create_plan.emoji, create_plan.currency, me.id)
    returning id into new_plan;
  insert into public.plan_members (plan_id, user_id, display_name, avatar_path, role, position)
    values (new_plan, me.id, me.display_name, me.avatar_path, 'admin', 0)
    returning * into creator;
  perform private.log_activity(creator, 'plan.created', 'plan', new_plan);
  return new_plan;
end;
$$;

-- The Plans of the caller, or one of them, with everybody who is or was in it and how each one stands.
-- One request draws the list, and opening a Plan from it needs no other.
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
  members jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    plan.id, plan.name, plan.emoji, plan.currency, plan.status, plan.created_by,
    private.has_movements(plan.id), plan.last_activity_at, me.id, everybody.members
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

create function public.update_plan(plan_id uuid, name text, emoji text, currency text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  before public.plans;
  changes jsonb;
begin
  select * into before from public.plans as plan where plan.id = update_plan.plan_id;
  if before.currency <> update_plan.currency and private.has_movements(before.id) then
    raise exception 'currency_locked';
  end if;

  -- Only what changed, as [before, after].
  select coalesce(jsonb_object_agg(field, jsonb_build_array(old_value, new_value)), '{}')
    into changes
    from (values
      ('name', before.name, update_plan.name),
      ('emoji', before.emoji, update_plan.emoji),
      ('currency', before.currency, update_plan.currency)
    ) as field (field, old_value, new_value)
    where old_value <> new_value;
  if changes = '{}' then
    return;
  end if;

  update public.plans as plan
    set name = update_plan.name, emoji = update_plan.emoji, currency = update_plan.currency
    where plan.id = before.id;
  perform private.log_activity(me, 'plan.updated', 'plan', before.id, changes);
end;
$$;

create function public.archive_plan(plan_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
begin
  update public.plans as plan set status = 'archived' where plan.id = me.plan_id;
  perform private.log_activity(me, 'plan.archived', 'plan', me.plan_id);
end;
$$;

create function public.reopen_plan(plan_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members :=
    private.enter_plan(plan_id, needs_admin => true, needs_active => false);
begin
  update public.plans as plan
    set status = 'active'
    where plan.id = me.plan_id and plan.status = 'archived';
  if found then
    perform private.log_activity(me, 'plan.reopened', 'plan', me.plan_id);
  end if;
end;
$$;

-- Only a Plan where nothing would be lost; the others are archived.
create function public.delete_plan(plan_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members :=
    private.enter_plan(plan_id, needs_admin => true, needs_active => false);
begin
  if private.has_movements(me.plan_id) then
    raise exception 'plan_has_movements';
  end if;
  delete from public.plans as plan where plan.id = me.plan_id;
end;
$$;

-- ── Its members ─────────────────────────────────────────────────────────────────────────────────

create function public.add_pending_member(plan_id uuid, name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  new_member uuid;
begin
  perform private.require_room(me.plan_id);
  insert into public.plan_members (plan_id, display_name, position)
    values (me.plan_id, add_pending_member.name, private.next_position(me.plan_id))
    returning id into new_member;
  perform private.log_activity(
    me, 'member.added', 'member', new_member, jsonb_build_object('name', add_pending_member.name)
  );
  return new_member;
end;
$$;

-- People with an account choose their own name.
create function public.rename_pending_member(plan_id uuid, member_id uuid, name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  member constant public.plan_members := private.find_member(me.plan_id, member_id);
begin
  if member.user_id is not null then
    raise exception 'member_has_account';
  end if;
  if member.display_name = rename_pending_member.name then
    return;
  end if;
  update public.plan_members set display_name = rename_pending_member.name where id = member.id;
  perform private.log_activity(
    me, 'member.renamed', 'member', member.id,
    jsonb_build_object('name', jsonb_build_array(member.display_name, rename_pending_member.name))
  );
end;
$$;

create function public.set_member_role(plan_id uuid, member_id uuid, role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  member constant public.plan_members := private.find_member(me.plan_id, member_id);
begin
  if member.user_id is null then
    raise exception 'member_without_account';
  end if;
  if member.role = set_member_role.role then
    return;
  end if;
  if set_member_role.role <> 'admin' then
    perform private.require_not_creator(member, me);
    if private.is_last_admin(member) then
      raise exception 'last_admin';
    end if;
  end if;
  update public.plan_members as target set role = set_member_role.role where target.id = member.id;
  perform private.log_activity(
    me, 'member.role_changed', 'member', member.id, jsonb_build_object('role', set_member_role.role)
  );
end;
$$;

-- Whoever created the Plan answers only to themselves: somebody just made admin cannot take it over.
create function private.require_not_creator(member public.plan_members, caller public.plan_members)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if member.id <> caller.id and exists (
    select 1 from public.plans where id = member.plan_id and created_by = member.user_id
  ) then
    raise exception 'creator_protected';
  end if;
end;
$$;

create function public.remove_member(plan_id uuid, member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  member constant public.plan_members := private.find_member(me.plan_id, member_id);
begin
  if member.id = me.id then
    raise exception 'use_leave_plan';
  end if;
  perform private.require_not_creator(member, me);
  perform private.require_zero_balance(member);
  update public.plan_members set status = 'removed', role = 'member' where id = member.id;
  perform private.log_activity(me, 'member.removed', 'member', member.id);
end;
$$;

create function public.leave_plan(plan_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Leaving changes nobody's accounts, so it works in an archived Plan too.
  me constant public.plan_members := private.enter_plan(plan_id, needs_active => false);
begin
  if not exists (
    select 1
    from public.plan_members as other
    where other.plan_id = me.plan_id and other.id <> me.id
      and other.user_id is not null and other.status = 'active'
  ) then
    raise exception 'only_account';
  end if;
  if private.is_last_admin(me) then
    raise exception 'last_admin';
  end if;
  perform private.require_zero_balance(me);
  update public.plan_members set status = 'left', role = 'member' where id = me.id;
  perform private.log_activity(me, 'member.left', 'member', me.id);
end;
$$;

-- ── When an account is deleted ──────────────────────────────────────────────────────────────────

-- Runs for every way an account can go away. The accounts of the others stay as they were; the Plan gets
-- another admin if it needs one, or goes away when nobody could open it again.
create function private.leave_plans_for_good()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  plan uuid;
  member public.plan_members;
  heir public.plan_members;
begin
  -- Always in the same order, so two deletions at once cannot wait for each other.
  for plan in
    select plan_id from public.plan_members where user_id = old.id order by plan_id
  loop
    perform 1 from public.plans where id = plan for no key update;
    select * into member from public.plan_members where plan_id = plan and user_id = old.id;

    select * into heir
      from public.plan_members
      where plan_id = member.plan_id and id <> member.id
        and user_id is not null and status = 'active'
      order by role, position -- 'admin' sorts before 'member'
      limit 1;
    if heir.id is null then
      delete from public.plans where id = member.plan_id;
      continue;
    end if;

    if member.role = 'admin' and heir.role <> 'admin' then
      update public.plan_members set role = 'admin' where id = heir.id;
      perform private.log_activity(
        heir, 'member.role_changed', 'member', heir.id, '{"role": "admin", "inherited": true}'
      );
    end if;
    update public.plan_members
      set user_id = null, display_name = 'Usuario eliminado', avatar_path = null,
          role = 'member', status = 'deleted'
      where id = member.id;
    perform private.log_activity(member, 'member.deleted', 'member', member.id);
  end loop;
  return old;
end;
$$;

create trigger leave_plans_before_deletion
  before delete on public.profiles
  for each row execute function private.leave_plans_for_good();

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on all functions in schema private from public, anon;
grant execute on function
  public.create_plan(text, text, text),
  public.my_plans(uuid),
  public.update_plan(uuid, text, text, text),
  public.archive_plan(uuid),
  public.reopen_plan(uuid),
  public.delete_plan(uuid),
  public.add_pending_member(uuid, text),
  public.rename_pending_member(uuid, uuid, text),
  public.set_member_role(uuid, uuid, text),
  public.remove_member(uuid, uuid),
  public.leave_plan(uuid)
to authenticated;
