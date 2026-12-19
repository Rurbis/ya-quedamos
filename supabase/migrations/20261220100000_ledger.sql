-- Expenses, who paid them and how they are split (SPEC-ledger §5). Members read these tables; every change
-- goes through the functions below, which also write it down in the activity log.

create table public.expenses (
  -- Chosen by the browser, so that sending the same expense twice creates it once.
  id uuid primary key,
  plan_id uuid not null references public.plans (id) on delete cascade,
  description text not null,
  -- Up to 1,000 million pesos: the split multiplies it by 10,000 at most and stays exact in JavaScript.
  amount_minor bigint not null,
  -- A day, not a moment: the one on the calendar of whoever wrote it down.
  spent_on date not null,
  category text not null,
  notes text,
  split_method text not null,
  created_by_member_id uuid not null,
  -- Grows with each change, to notice that somebody else changed it in the meantime.
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by_member_id uuid,

  constraint expenses_description_clean check (private.is_clean_line(description, 60)),
  constraint expenses_amount_in_range check (amount_minor between 1 and 100000000000),
  -- Mirrors src/lib/expenses/categories.ts.
  constraint expenses_category_known check (
    category in (
      'food', 'groceries', 'transport', 'fuel', 'lodging', 'fun', 'services', 'rent', 'shopping',
      'health', 'other'
    )
  ),
  -- Several lines are fine; other control characters and invisible ones are not.
  constraint expenses_notes_clean check (
    char_length(notes) between 1 and 500
    and notes !~ '^\s|\s$|[\u0001-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]'
  ),
  constraint expenses_split_method_known
    check (split_method in ('equal', 'exact', 'percent', 'shares')),
  constraint expenses_deleted_by_somebody
    check ((deleted_at is null) = (deleted_by_member_id is null)),
  constraint expenses_creator_in_plan
    foreign key (plan_id, created_by_member_id) references public.plan_members (plan_id, id),
  constraint expenses_deleter_in_plan
    foreign key (plan_id, deleted_by_member_id) references public.plan_members (plan_id, id),
  constraint expenses_in_plan unique (plan_id, id)
);
create index expenses_newest on public.expenses (plan_id, spent_on desc, created_at desc, id)
  where deleted_at is null;
create index expenses_trash on public.expenses (plan_id, deleted_at desc)
  where deleted_at is not null;
create index expenses_author on public.expenses (plan_id, created_by_member_id, created_at);

-- plan_id is here too so that the database itself refuses people from another Plan. It points at the Plan
-- so that deleting one takes these rows along before it checks that nobody needs its members.
create table public.expense_payers (
  plan_id uuid not null references public.plans (id) on delete cascade,
  expense_id uuid not null,
  member_id uuid not null,
  amount_minor bigint not null,

  primary key (expense_id, member_id),
  constraint expense_payers_amount_positive check (amount_minor > 0),
  constraint expense_payers_expense
    foreign key (plan_id, expense_id) references public.expenses (plan_id, id) on delete cascade,
  constraint expense_payers_member
    foreign key (plan_id, member_id) references public.plan_members (plan_id, id)
);
create index expense_payers_member on public.expense_payers (plan_id, member_id);

create table public.expense_splits (
  plan_id uuid not null references public.plans (id) on delete cascade,
  expense_id uuid not null,
  member_id uuid not null,
  -- What this person has to pay. Zero is possible: one centavo among three.
  amount_minor bigint not null,
  -- 1 in equal parts, hundredths of a percent, or shares. Null for exact amounts.
  weight integer,

  primary key (expense_id, member_id),
  constraint expense_splits_amount_not_negative check (amount_minor >= 0),
  constraint expense_splits_weight_in_range check (weight between 1 and 10000),
  constraint expense_splits_expense
    foreign key (plan_id, expense_id) references public.expenses (plan_id, id) on delete cascade,
  constraint expense_splits_member
    foreign key (plan_id, member_id) references public.plan_members (plan_id, id)
);
create index expense_splits_member on public.expense_splits (plan_id, member_id);

revoke all on public.expenses, public.expense_payers, public.expense_splits
  from anon, authenticated;
grant select on public.expenses, public.expense_payers, public.expense_splits to authenticated;

alter table public.expenses enable row level security;
alter table public.expense_payers enable row level security;
alter table public.expense_splits enable row level security;

create policy "Members read the expenses of their Plans"
  on public.expenses for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

create policy "Members read who paid in their Plans"
  on public.expense_payers for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

create policy "Members read how their Plans split"
  on public.expense_splits for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

create trigger expenses_touch_updated_at
  before update on public.expenses
  for each row execute function private.touch_updated_at();

-- ── The accounts ────────────────────────────────────────────────────────────────────────────────

-- What each member is owed (positive) or owes (negative): what they paid minus what is theirs to pay.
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
  )
  select member.id, coalesce(sum(movements.amount_minor), 0)::bigint
  from public.plan_members as member
  left join movements on movements.member_id = member.id
  where member.plan_id = plan
  group by member.id
$$;

-- Whether the Plan has something that would be lost. What is in the trash does not count.
create or replace function private.has_movements(plan uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.expenses where plan_id = plan and deleted_at is null)
$$;

-- An amount means nothing without its currency, and what is in the trash can come back.
create function private.lock_currency()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.expenses where plan_id = new.id) then
    raise exception 'currency_locked';
  end if;
  return new;
end;
$$;

create trigger plans_lock_currency
  before update of currency on public.plans
  for each row
  when (new.currency <> old.currency)
  execute function private.lock_currency();

-- ── Writing an expense ──────────────────────────────────────────────────────────────────────────

/*
 * Splits an amount in proportion to the weights with the largest-remainder method, so the parts always
 * add up to it. Ties go to whoever comes first. The same as allocate() in src/lib/money/allocate.ts,
 * which draws the parts before they are saved.
 */
create function private.allocate(total bigint, weights bigint[])
returns bigint[]
language sql
immutable
set search_path = ''
as $$
  with shares as (
    select
      place,
      total * weight / sum(weight) over ()::bigint as part,
      total * weight % sum(weight) over ()::bigint as rest
    from unnest(weights) with ordinality as item (weight, place)
  ), turns as (
    select
      place, part,
      row_number() over (order by rest desc, place) as turn,
      total - sum(part) over () as leftover
    from shares
  )
  select array_agg(part + case when turn <= leftover then 1 else 0 end order by place) from turns
$$;

/*
 * Saves who paid and how it is split, in place of what there was. The browser says who takes part and
 * with what value (a weight, or the amount when the method is 'exact'); the parts are worked out here.
 */
create function private.write_expense_parts(expense public.expenses, payers jsonb, split jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Whoever was already in the expense can stay in it, even if they left the Plan.
  allowed constant uuid[] := array(
    select id from public.plan_members where plan_id = expense.plan_id and status = 'active'
    union
    select member_id from public.expense_payers where expense_id = expense.id
    union
    select member_id from public.expense_splits where expense_id = expense.id
  );
  total_value numeric;
begin
  if exists (
    select 1
    from (
      select member_id from jsonb_to_recordset(payers) as payer (member_id uuid)
      union all
      select member_id from jsonb_to_recordset(split) as part (member_id uuid)
    ) as somebody
    where member_id is null or member_id <> all (allowed)
  ) then
    raise exception 'member_not_found';
  end if;

  delete from public.expense_payers where expense_id = expense.id;
  delete from public.expense_splits where expense_id = expense.id;

  insert into public.expense_payers (plan_id, expense_id, member_id, amount_minor)
    select expense.plan_id, expense.id, payer.member_id, payer.amount_minor
    from jsonb_to_recordset(payers) as payer (member_id uuid, amount_minor bigint);
  if (
    select sum(amount_minor) from public.expense_payers where expense_id = expense.id
  ) is distinct from expense.amount_minor then
    raise exception 'payers_do_not_add_up';
  end if;

  select sum(part.value) into total_value
    from jsonb_to_recordset(split) as part (value bigint);
  if total_value is null
    or (expense.split_method = 'exact' and total_value <> expense.amount_minor)
    or (expense.split_method = 'percent' and total_value <> 10000)
    or exists (
      select 1
      from jsonb_to_recordset(split) as part (value bigint)
      where part.value is null or part.value < 1
        or (expense.split_method = 'equal' and part.value <> 1)
        or (expense.split_method = 'shares' and part.value > 99)
    ) then
    raise exception 'split_does_not_add_up';
  end if;

  if expense.split_method = 'exact' then
    insert into public.expense_splits (plan_id, expense_id, member_id, amount_minor)
      select expense.plan_id, expense.id, part.member_id, part.value
      from jsonb_to_recordset(split) as part (member_id uuid, value bigint);
  else
    insert into public.expense_splits (plan_id, expense_id, member_id, amount_minor, weight)
      select
        expense.plan_id, expense.id, listed.member_ids[turn], listed.amounts[turn],
        listed.weights[turn]
      from (
        select
          array_agg(member.id order by member.position) as member_ids,
          array_agg(part.value order by member.position) as weights,
          private.allocate(
            expense.amount_minor, array_agg(part.value order by member.position)
          ) as amounts
        from jsonb_to_recordset(split) as part (member_id uuid, value bigint)
        join public.plan_members as member on member.id = part.member_id
      ) as listed
      cross join lateral generate_subscripts(listed.member_ids, 1) as turn;
  end if;
end;
$$;

-- Everything about an expense that the history compares, with the members in order of arrival.
create function private.describe_expense(expense public.expenses)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'description', expense.description,
    'amount_minor', expense.amount_minor,
    'spent_on', expense.spent_on,
    'category', expense.category,
    'notes', expense.notes,
    'split_method', expense.split_method,
    'payers', (
      select jsonb_agg(
        jsonb_build_object('member_id', payer.member_id, 'amount_minor', payer.amount_minor)
        order by member.position
      )
      from public.expense_payers as payer
      join public.plan_members as member on member.id = payer.member_id
      where payer.expense_id = expense.id
    ),
    -- The value that was typed, not the part: another amount in equal parts is not another split.
    'split', (
      select jsonb_agg(
        jsonb_build_object(
          'member_id', part.member_id, 'value', coalesce(part.weight, part.amount_minor)
        )
        order by member.position
      )
      from public.expense_splits as part
      join public.plan_members as member on member.id = part.member_id
      where part.expense_id = expense.id
    )
  )
$$;

-- The day is the one of whoever writes it down, who can be a day ahead of this server.
create function private.require_past_day(day date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if day is null or day < date '2000-01-01' or day > current_date + 1 then
    raise exception 'day_out_of_range';
  end if;
end;
$$;

-- An expense of the caller's Plan that the caller may change: their own, or any for an admin.
create function private.find_own_expense(me public.plan_members, expense uuid)
returns public.expenses
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_expense public.expenses;
begin
  select * into found_expense
    from public.expenses
    where plan_id = me.plan_id and id = expense and deleted_at is null;
  if found_expense.id is null then
    raise exception 'expense_not_found';
  end if;
  if found_expense.created_by_member_id <> me.id and me.role <> 'admin' then
    raise exception 'not_your_expense';
  end if;
  return found_expense;
end;
$$;

create function public.create_expense(
  plan_id uuid,
  expense_id uuid,
  description text,
  amount_minor bigint,
  spent_on date,
  category text,
  split_method text,
  payers jsonb,
  split jsonb,
  notes text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  new_expense public.expenses;
begin
  -- The answer got lost on the way and the browser asks again: it is already saved.
  if exists (
    select 1
    from public.expenses as expense
    where expense.id = create_expense.expense_id and expense.plan_id = me.plan_id
      and expense.created_by_member_id = me.id
  ) then
    return;
  end if;
  if (
    select count(*)
    from public.expenses as expense
    where expense.plan_id = me.plan_id and expense.created_by_member_id = me.id
      and expense.created_at > now() - interval '1 day'
  ) >= 200 then
    raise exception 'too_many_expenses';
  end if;
  perform private.require_past_day(spent_on);

  insert into public.expenses (
      id, plan_id, description, amount_minor, spent_on, category, notes, split_method,
      created_by_member_id
    )
    values (
      expense_id, me.plan_id, create_expense.description, create_expense.amount_minor,
      create_expense.spent_on, create_expense.category, create_expense.notes,
      create_expense.split_method, me.id
    )
    returning * into new_expense;
  perform private.write_expense_parts(new_expense, payers, split);
  perform private.log_activity(
    me, 'expense.created', 'expense', new_expense.id,
    jsonb_build_object(
      'description', new_expense.description, 'amount_minor', new_expense.amount_minor
    )
  );
end;
$$;

-- version is the one that was on the screen: if it is not the current one, nothing is overwritten.
create function public.update_expense(
  plan_id uuid,
  expense_id uuid,
  version integer,
  description text,
  amount_minor bigint,
  spent_on date,
  category text,
  split_method text,
  payers jsonb,
  split jsonb,
  notes text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  before constant public.expenses := private.find_own_expense(me, expense_id);
  facts_before constant jsonb := private.describe_expense(before);
  after public.expenses;
  changes jsonb;
begin
  if before.version is distinct from update_expense.version then
    raise exception 'expense_changed';
  end if;
  perform private.require_past_day(spent_on);

  update public.expenses as expense
    set description = update_expense.description, amount_minor = update_expense.amount_minor,
        spent_on = update_expense.spent_on, category = update_expense.category,
        notes = update_expense.notes, split_method = update_expense.split_method,
        version = before.version + 1
    where expense.id = before.id
    returning * into after;
  perform private.write_expense_parts(after, payers, split);

  -- Only what changed, as [before, after].
  select jsonb_object_agg(fact.key, jsonb_build_array(facts_before -> fact.key, fact.value))
    into changes
    from jsonb_each(private.describe_expense(after)) as fact
    where fact.value is distinct from facts_before -> fact.key;
  if changes is not null then
    perform private.log_activity(
      me, 'expense.updated', 'expense', after.id,
      changes || jsonb_build_object('title', after.description)
    );
  end if;
end;
$$;

-- To the trash: it stops counting, and an admin can bring it back.
create function public.delete_expense(plan_id uuid, expense_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  expense constant public.expenses := private.find_own_expense(me, expense_id);
begin
  update public.expenses as target
    set deleted_at = now(), deleted_by_member_id = me.id, version = expense.version + 1
    where target.id = expense.id;
  perform private.log_activity(
    me, 'expense.deleted', 'expense', expense.id,
    jsonb_build_object('description', expense.description, 'amount_minor', expense.amount_minor)
  );
end;
$$;

create function public.restore_expense(plan_id uuid, expense_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id, needs_admin => true);
  restored public.expenses;
begin
  update public.expenses as expense
    set deleted_at = null, deleted_by_member_id = null, version = expense.version + 1
    where expense.id = restore_expense.expense_id and expense.plan_id = me.plan_id
      and expense.deleted_at is not null
    returning * into restored;
  if restored.id is null then
    raise exception 'expense_not_found';
  end if;
  perform private.log_activity(
    me, 'expense.restored', 'expense', restored.id,
    jsonb_build_object('description', restored.description, 'amount_minor', restored.amount_minor)
  );
end;
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.lock_currency(),
  private.allocate(bigint, bigint[]),
  private.write_expense_parts(public.expenses, jsonb, jsonb),
  private.describe_expense(public.expenses),
  private.require_past_day(date),
  private.find_own_expense(public.plan_members, uuid),
  public.create_expense(uuid, uuid, text, bigint, date, text, text, jsonb, jsonb, text),
  public.update_expense(uuid, uuid, integer, text, bigint, date, text, text, jsonb, jsonb, text),
  public.delete_expense(uuid, uuid),
  public.restore_expense(uuid, uuid)
from public, anon;
grant execute on function
  public.create_expense(uuid, uuid, text, bigint, date, text, text, jsonb, jsonb, text),
  public.update_expense(uuid, uuid, integer, text, bigint, date, text, text, jsonb, jsonb, text),
  public.delete_expense(uuid, uuid),
  public.restore_expense(uuid, uuid)
to authenticated;
