-- The trash of Plans (SPEC-plans §3): deleting one keeps it for 30 days, and an admin brings it back or
-- deletes it for good. Still only a Plan with nothing to lose; the others are archived.

alter table public.plans add column trashed_at timestamptz;
alter table public.plans drop constraint plans_status_known;
alter table public.plans
  add constraint plans_status_known check (status in ('active', 'archived', 'trashed')),
  add constraint plans_trashed_has_date check ((status = 'trashed') = (trashed_at is not null));

-- ── Changes in a Plan ───────────────────────────────────────────────────────────────────────────

-- The same as before, and it tells a Plan in the trash from an archived one.
create or replace function private.enter_plan(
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
  if needs_active and plan_status = 'trashed' then
    raise exception 'plan_trashed';
  end if;
  if needs_active and plan_status <> 'active' then
    raise exception 'plan_archived';
  end if;
  if (needs_admin or needs_active) and exists (
    select 1
    from public.activity_log as entry
    where entry.plan_id = plan and entry.actor_member_id = caller.id
      and entry.created_at > now() - interval '1 day'
    order by entry.created_at desc
    offset 499
  ) then
    raise exception 'too_many_changes';
  end if;
  return caller;
end;
$$;

-- To the trash. A Plan that is already there keeps its date.
create or replace function public.delete_plan(plan_id uuid)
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
  update public.plans as plan
    set status = 'trashed', trashed_at = now()
    where plan.id = me.plan_id and plan.status <> 'trashed';
  if found then
    perform private.log_activity(me, 'plan.trashed', 'plan', me.plan_id);
  end if;
end;
$$;

-- Back to the open ones, whatever it was before.
create function public.restore_plan(plan_id uuid)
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
    set status = 'active', trashed_at = null
    where plan.id = me.plan_id and plan.status = 'trashed';
  if found then
    perform private.log_activity(me, 'plan.restored', 'plan', me.plan_id);
  end if;
end;
$$;

-- Only from the trash, so nothing goes away in one step.
create function public.delete_plan_forever(plan_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members :=
    private.enter_plan(plan_id, needs_admin => true, needs_active => false);
begin
  delete from public.plans as plan where plan.id = me.plan_id and plan.status = 'trashed';
  if not found then
    raise exception 'plan_not_in_trash';
  end if;
end;
$$;

-- ── The list ────────────────────────────────────────────────────────────────────────────────────

-- The same as before, plus when each Plan was made and when it went to the trash.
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
  created_at timestamptz,
  last_activity_at timestamptz,
  trashed_at timestamptz,
  my_member_id uuid,
  members jsonb,
  join_requests jsonb,
  pending_settlements jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    plan.id, plan.name, plan.emoji, plan.currency, plan.status, plan.created_by,
    private.has_movements(plan.id), plan.created_at, plan.last_activity_at, plan.trashed_at, me.id, everybody.members,
    case when me.role = 'admin' and plan.status = 'active' then private.waiting_for(plan.id)
      else '[]' end,
    private.pending_settlements(plan.id)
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
  order by plan.status <> 'active', plan.last_activity_at desc, plan.id
$$;

-- ── The daily task empties what is due ──────────────────────────────────────────────────────────

create or replace function public.run_daily_tasks()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.plans
    where status = 'trashed' and trashed_at <= now() - interval '30 days';
  perform private.watch_free_space();
  return private.write_due_expenses();
end;
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  public.restore_plan(uuid),
  public.delete_plan_forever(uuid),
  public.my_plans(uuid)
from public, anon;
grant execute on function
  public.restore_plan(uuid),
  public.delete_plan_forever(uuid),
  public.my_plans(uuid)
to authenticated;
