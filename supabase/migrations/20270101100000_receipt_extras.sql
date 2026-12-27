-- The discount, the tip, the taxes and other charges of an expense split by item (SPEC-receipts §3 and §5).
-- Until now they were only the difference between the total and the items: nobody could write them down.

-- They are lines of the same bill, so they are kept with the items and come in the same list. A browser
-- that does not know them yet sends items only, as before.
alter table public.expense_items
  add column kind text not null default 'item',
  add constraint expense_items_kind_known
    check (kind in ('item', 'discount', 'tip', 'tax', 'other'));
-- One of each: the amount is always positive, and the discount is taken off.
create unique index expense_items_one_extra
  on public.expense_items (plan_id, expense_id, kind) where kind <> 'item';

-- The same as before: they have no owner, so private.split_by_item() already leaves them out, and each
-- person's part of the total follows what they had.
create or replace function private.write_expense_parts(
  expense public.expenses, payers jsonb, split jsonb, items jsonb
)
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
  is_by_item constant boolean := expense.split_method = 'items';
  total_value numeric;
begin
  if exists (
    select 1
    from (
      select member_id from jsonb_to_recordset(payers) as payer (member_id uuid)
      union all
      select member_id from jsonb_to_recordset(split) as part (member_id uuid)
      where not is_by_item
      union all
      select taken.value::uuid
      from jsonb_to_recordset(items) as item (member_ids jsonb)
      cross join lateral jsonb_array_elements_text(item.member_ids) as taken
      where is_by_item
    ) as somebody
    where member_id is null or member_id <> all (allowed)
  ) then
    raise exception 'member_not_found';
  end if;

  delete from public.expense_payers where expense_id = expense.id;
  delete from public.expense_splits where expense_id = expense.id;
  delete from public.expense_items where plan_id = expense.plan_id and expense_id = expense.id;

  insert into public.expense_payers (plan_id, expense_id, member_id, amount_minor)
    select expense.plan_id, expense.id, payer.member_id, payer.amount_minor
    from jsonb_to_recordset(payers) as payer (member_id uuid, amount_minor bigint);
  if (
    select sum(amount_minor) from public.expense_payers where expense_id = expense.id
  ) is distinct from expense.amount_minor then
    raise exception 'payers_do_not_add_up';
  end if;

  if is_by_item then
    -- Something without an owner would be charged to the others without saying it.
    -- The rest of the bill is the other way around: it belongs to everybody.
    if (
      select count(*) filter (where line.kind = 'item') not between 1 and 100
        or count(*) filter (where line.kind <> 'item') > 4
        or bool_or((line.kind = 'item') = (line.owners = 0))
        or sum(line.amount_minor) filter (where line.kind = 'item') > 100000000000
      from (
        select coalesce(item.kind, 'item') as kind, item.amount_minor,
          coalesce(jsonb_array_length(item.member_ids), 0) as owners
        from jsonb_to_recordset(items) as item (kind text, amount_minor bigint, member_ids jsonb)
      ) as line
    ) then
      raise exception 'items_do_not_add_up';
    end if;

    insert into public.expense_items (plan_id, expense_id, position, kind, name, amount_minor)
      select expense.plan_id, expense.id, item.place, coalesce(item.facts ->> 'kind', 'item'),
          item.facts ->> 'name', (item.facts ->> 'amount_minor')::bigint
      from jsonb_array_elements(items) with ordinality as item (facts, place);
    insert into public.expense_item_members (plan_id, expense_id, position, member_id)
      select expense.plan_id, expense.id, item.place, taken.value::uuid
      from jsonb_array_elements(items) with ordinality as item (facts, place)
      cross join lateral jsonb_array_elements_text(item.facts -> 'member_ids') as taken;
    insert into public.expense_splits (plan_id, expense_id, member_id, amount_minor)
      select expense.plan_id, expense.id, part.member_id, part.amount_minor
      from private.split_by_item(expense) as part;
    return;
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

-- The same as before, with the extras apart: the history can say which one changed.
create or replace function private.describe_expense(expense public.expenses)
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
    'receipt_path', expense.receipt_path,
    'payers', (
      select jsonb_agg(
        jsonb_build_object('member_id', payer.member_id, 'amount_minor', payer.amount_minor)
        order by member.position
      )
      from public.expense_payers as payer
      join public.plan_members as member on member.id = payer.member_id
      where payer.expense_id = expense.id
    ),
    -- The value that was typed, not the part: another amount in equal parts is not another split. By
    -- item nothing is typed here: what each person had is in the items.
    'split', (
      select jsonb_agg(
        jsonb_build_object(
          'member_id', part.member_id,
          'value', case when expense.split_method = 'items' then 1
            else coalesce(part.weight, part.amount_minor) end
        )
        order by member.position
      )
      from public.expense_splits as part
      join public.plan_members as member on member.id = part.member_id
      where part.expense_id = expense.id
    ),
    -- A whole ticket would not fit in one line of the history: how many there were, and a mark that
    -- changes when any of them does.
    'items', (
      select jsonb_build_object(
        'count', count(*),
        'mark', md5(jsonb_agg(
          jsonb_build_array(item.name, item.amount_minor, (
            select jsonb_agg(taken.member_id order by taken.member_id)
            from public.expense_item_members as taken
            where taken.plan_id = item.plan_id and taken.expense_id = item.expense_id
              and taken.position = item.position
          )) order by item.position
        )::text)
      )
      from public.expense_items as item
      where item.plan_id = expense.plan_id and item.expense_id = expense.id and item.kind = 'item'
      having count(*) > 0
    ),
    'extras', (
      select jsonb_object_agg(extra.kind, extra.amount_minor)
      from public.expense_items as extra
      where extra.plan_id = expense.plan_id and extra.expense_id = expense.id
        and extra.kind <> 'item'
    )
  )
$$;

-- The same as before, with what each line is.
create or replace function private.keep_known_parts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.payers := coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'member_id', (payer.value ->> 'member_id')::uuid,
        'amount_minor', (payer.value ->> 'amount_minor')::bigint
      ) order by payer.place
    )
    from jsonb_array_elements(new.payers) with ordinality as payer (value, place)
  ), '[]');
  new.split := case
    when new.split_method = 'items' then '[]'
    else coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'member_id', (part.value ->> 'member_id')::uuid, 'value', (part.value ->> 'value')::bigint
        ) order by part.place
      )
      from jsonb_array_elements(new.split) with ordinality as part (value, place)
    ), '[]')
  end;
  new.items := (
    select jsonb_agg(
      jsonb_build_object(
        'name', item.value ->> 'name',
        'amount_minor', (item.value ->> 'amount_minor')::bigint,
        'member_ids', coalesce((
          select jsonb_agg(taken.value::uuid order by taken.place)
          from jsonb_array_elements_text(item.value -> 'member_ids') with ordinality as taken (value, place)
        ), '[]')
      ) || case
        when item.value ->> 'kind' <> 'item' then jsonb_build_object('kind', item.value ->> 'kind')
        else '{}'
      end order by item.place
    )
    from jsonb_array_elements(new.items) with ordinality as item (value, place)
  );
  return new;
end;
$$;
