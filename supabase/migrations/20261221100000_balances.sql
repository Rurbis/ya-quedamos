-- Payments between members (SPEC-balances §5). The app never moves money: somebody writes down that they
-- paid, and whoever received it says whether it is true. Only then does it count.

create table public.settlements (
  -- Chosen by the browser, so that sending the same payment twice creates it once.
  id uuid primary key,
  -- Points at the Plan so that deleting one takes these rows along before it checks its members.
  plan_id uuid not null references public.plans (id) on delete cascade,
  from_member_id uuid not null,
  to_member_id uuid not null,
  amount_minor bigint not null,
  status text not null,
  created_by_member_id uuid not null,
  -- Who confirmed, rejected or cancelled it.
  decided_by_member_id uuid,
  created_at timestamptz not null default now(),
  decided_at timestamptz,

  constraint settlements_between_two check (from_member_id <> to_member_id),
  constraint settlements_amount_in_range check (amount_minor between 1 and 100000000000),
  constraint settlements_status_known
    check (status in ('pending', 'confirmed', 'rejected', 'cancelled')),
  constraint settlements_decided_by_somebody check (
    (status = 'pending') = (decided_by_member_id is null)
    and (status = 'pending') = (decided_at is null)
  ),
  constraint settlements_payer_in_plan
    foreign key (plan_id, from_member_id) references public.plan_members (plan_id, id),
  constraint settlements_receiver_in_plan
    foreign key (plan_id, to_member_id) references public.plan_members (plan_id, id),
  constraint settlements_creator_in_plan
    foreign key (plan_id, created_by_member_id) references public.plan_members (plan_id, id),
  constraint settlements_decider_in_plan
    foreign key (plan_id, decided_by_member_id) references public.plan_members (plan_id, id)
);
create index settlements_newest on public.settlements (plan_id, created_at desc, id);
create index settlements_payer on public.settlements (plan_id, from_member_id);
create index settlements_receiver on public.settlements (plan_id, to_member_id);

revoke all on public.settlements from anon, authenticated;
grant select on public.settlements to authenticated;

alter table public.settlements enable row level security;

create policy "Members read the payments of their Plans"
  on public.settlements for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

-- ── The accounts ────────────────────────────────────────────────────────────────────────────────

-- What they paid, minus what is theirs to pay, plus the payments they made, minus those they received.
create or replace function private.member_balances(plan uuid)
returns table (member_id uuid, balance_minor bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with movements as (
    select payer.member_id, payer.amount_minor
    from public.expense_payers as payer
    join public.expenses as expense on expense.id = payer.expense_id
    where expense.plan_id = plan and expense.deleted_at is null
    union all
    select part.member_id, -part.amount_minor
    from public.expense_splits as part
    join public.expenses as expense on expense.id = part.expense_id
    where expense.plan_id = plan and expense.deleted_at is null
    union all
    select side.member_id, side.amount_minor
    from public.settlements as settlement
    cross join lateral (values
      (settlement.from_member_id, settlement.amount_minor),
      (settlement.to_member_id, -settlement.amount_minor)
    ) as side (member_id, amount_minor)
    where settlement.plan_id = plan and settlement.status = 'confirmed'
  )
  select member.id, coalesce(sum(movements.amount_minor), 0)::bigint
  from public.plan_members as member
  left join movements on movements.member_id = member.id
  where member.plan_id = plan
  group by member.id
$$;

-- Whether the Plan has something that would be lost. What is in the trash, or was not accepted, does not
-- count.
create or replace function private.has_movements(plan uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.expenses where plan_id = plan and deleted_at is null)
    or exists (
      select 1 from public.settlements
      where plan_id = plan and status in ('pending', 'confirmed')
    )
$$;

-- An amount means nothing without its currency, and the history keeps every one of them.
create or replace function private.lock_currency()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.expenses where plan_id = new.id)
    or exists (select 1 from public.settlements where plan_id = new.id) then
    raise exception 'currency_locked';
  end if;
  return new;
end;
$$;

/*
 * Where the balance of somebody comes from: each expense and each confirmed payment that changes it, the
 * latest first. It runs with the permissions of whoever asks, so a stranger gets nothing.
 */
create function public.member_account(plan_id uuid, member_id uuid, max_lines integer)
returns table (
  kind text,
  id uuid,
  happened_on date,
  happened_at timestamptz,
  -- Only in an expense.
  description text,
  category text,
  paid_minor bigint,
  part_minor bigint,
  -- Only in a payment: the other person.
  other_member_id uuid,
  -- Positive: it is in their favor.
  net_minor bigint
)
language sql
stable
set search_path = ''
as $$
  select line.*
  from (
    select
      'expense' as kind, expense.id, expense.spent_on as happened_on,
      expense.created_at as happened_at, expense.description, expense.category,
      coalesce(payer.amount_minor, 0) as paid_minor, coalesce(part.amount_minor, 0) as part_minor,
      null::uuid as other_member_id,
      coalesce(payer.amount_minor, 0) - coalesce(part.amount_minor, 0) as net_minor
    from public.expenses as expense
    left join public.expense_payers as payer
      on payer.expense_id = expense.id and payer.member_id = member_account.member_id
    left join public.expense_splits as part
      on part.expense_id = expense.id and part.member_id = member_account.member_id
    where expense.plan_id = member_account.plan_id and expense.deleted_at is null
      and (payer.member_id is not null or part.member_id is not null)
    union all
    select
      'settlement', settlement.id, settlement.created_at::date, settlement.created_at, null, null,
      null, null,
      case when settlement.from_member_id = member_account.member_id
        then settlement.to_member_id else settlement.from_member_id end,
      case when settlement.from_member_id = member_account.member_id
        then settlement.amount_minor else -settlement.amount_minor end
    from public.settlements as settlement
    where settlement.plan_id = member_account.plan_id and settlement.status = 'confirmed'
      and member_account.member_id in (settlement.from_member_id, settlement.to_member_id)
  ) as line
  order by line.happened_on desc, line.happened_at desc, line.id
  limit least(greatest(max_lines, 1), 1000)
$$;

-- ── Writing a payment ───────────────────────────────────────────────────────────────────────────

/*
 * Whether somebody can say that a payment arrived: whoever received it, because they are the one who
 * loses if it is not true. An admin answers for who has no account or is no longer in the Plan.
 */
create function private.answers_for(me public.plan_members, receiver uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select me.id = receiver or (
    me.role = 'admin' and exists (
      select 1 from public.plan_members as member
      where member.id = receiver and (member.user_id is null or member.status <> 'active')
    )
  )
$$;

create function private.log_settlement(me public.plan_members, settlement public.settlements)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.log_activity(
    me,
    'settlement.' || case when settlement.decided_by_member_id is null then 'created'
      else settlement.status end,
    'settlement', settlement.id,
    jsonb_build_object(
      'from', settlement.from_member_id, 'to', settlement.to_member_id,
      'amount_minor', settlement.amount_minor
    )
  )
$$;

-- Returns how it was left: confirmed when the caller is who would have to confirm it.
create function public.record_settlement(
  plan_id uuid,
  settlement_id uuid,
  from_member_id uuid,
  to_member_id uuid,
  amount_minor bigint
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  settlement public.settlements;
  confirmed boolean;
begin
  -- The answer got lost on the way and the browser asks again: it is already saved.
  select * into settlement
    from public.settlements as saved
    where saved.id = record_settlement.settlement_id and saved.plan_id = me.plan_id
      and saved.created_by_member_id = me.id;
  if settlement.id is not null then
    return settlement.status;
  end if;

  if me.role <> 'admin' and me.id not in (from_member_id, to_member_id) then
    raise exception 'not_your_settlement';
  end if;
  -- Whoever is in the Plan, or left it with something to settle.
  if from_member_id = to_member_id or (
    select count(*)
    from public.plan_members as member
    join private.member_balances(me.plan_id) as balance on balance.member_id = member.id
    where member.plan_id = me.plan_id
      and member.id in (record_settlement.from_member_id, record_settlement.to_member_id)
      and (member.status = 'active' or balance.balance_minor <> 0)
  ) <> 2 then
    raise exception 'member_not_found';
  end if;
  if (
    select count(*)
    from public.settlements as recent
    where recent.plan_id = me.plan_id and recent.created_by_member_id = me.id
      and recent.created_at > now() - interval '1 day'
  ) >= 100 then
    raise exception 'too_many_settlements';
  end if;

  confirmed := private.answers_for(me, to_member_id);
  insert into public.settlements (
      id, plan_id, from_member_id, to_member_id, amount_minor, status, created_by_member_id,
      decided_by_member_id, decided_at
    )
    values (
      settlement_id, me.plan_id, record_settlement.from_member_id, record_settlement.to_member_id,
      record_settlement.amount_minor, case when confirmed then 'confirmed' else 'pending' end, me.id,
      case when confirmed then me.id end, case when confirmed then now() end
    )
    returning * into settlement;
  perform private.log_settlement(me, settlement);
  return settlement.status;
end;
$$;

-- Confirms that a payment arrived, or says that it did not.
create function public.answer_settlement(plan_id uuid, settlement_id uuid, arrived boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  settlement public.settlements;
begin
  select * into settlement
    from public.settlements as saved
    where saved.id = answer_settlement.settlement_id and saved.plan_id = me.plan_id;
  if settlement.id is null then
    raise exception 'settlement_not_found';
  end if;
  if not private.answers_for(me, settlement.to_member_id) then
    raise exception 'not_your_settlement';
  end if;
  if settlement.status <> 'pending' then
    raise exception 'settlement_already_answered';
  end if;

  update public.settlements as target
    set status = case when arrived then 'confirmed' else 'rejected' end,
        decided_by_member_id = me.id, decided_at = now()
    where target.id = settlement.id
    returning * into settlement;
  perform private.log_settlement(me, settlement);
end;
$$;

-- One that waits is taken back by whoever wrote it down. One that counts, by whoever received it: undoing
-- it can only leave them with less. An admin can do both.
create function public.cancel_settlement(plan_id uuid, settlement_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  settlement public.settlements;
begin
  select * into settlement
    from public.settlements as saved
    where saved.id = cancel_settlement.settlement_id and saved.plan_id = me.plan_id;
  if settlement.id is null then
    raise exception 'settlement_not_found';
  end if;
  if settlement.status not in ('pending', 'confirmed') then
    raise exception 'settlement_already_answered';
  end if;
  if me.role <> 'admin' and me.id <> (
    case settlement.status
      when 'pending' then settlement.created_by_member_id
      else settlement.to_member_id
    end
  ) then
    raise exception 'not_your_settlement';
  end if;

  update public.settlements as target
    set status = 'cancelled', decided_by_member_id = me.id, decided_at = now()
    where target.id = settlement.id
    returning * into settlement;
  perform private.log_settlement(me, settlement);
end;
$$;

-- The payments of a Plan that wait for an answer, the first one first.
create function private.pending_settlements(plan uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(to_jsonb(settlement) order by settlement.created_at, settlement.id), '[]'
  )
  from public.settlements as settlement
  where settlement.plan_id = plan and settlement.status = 'pending'
$$;

-- The same as before, plus the payments that wait for an answer.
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
    private.has_movements(plan.id), plan.last_activity_at, me.id, everybody.members,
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
  order by plan.status = 'archived', plan.last_activity_at desc, plan.id
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.answers_for(public.plan_members, uuid),
  private.log_settlement(public.plan_members, public.settlements),
  private.pending_settlements(uuid),
  public.my_plans(uuid),
  public.member_account(uuid, uuid, integer),
  public.record_settlement(uuid, uuid, uuid, uuid, bigint),
  public.answer_settlement(uuid, uuid, boolean),
  public.cancel_settlement(uuid, uuid)
from public, anon;
grant execute on function
  public.my_plans(uuid),
  public.member_account(uuid, uuid, integer),
  public.record_settlement(uuid, uuid, uuid, uuid, bigint),
  public.answer_settlement(uuid, uuid, boolean),
  public.cancel_settlement(uuid, uuid)
to authenticated;
