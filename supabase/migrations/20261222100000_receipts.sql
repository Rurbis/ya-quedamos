-- Splitting by item, the photo of the ticket and the limits of reading it with AI (SPEC-receipts §5).

-- ── Splitting by item ───────────────────────────────────────────────────────────────────────────

alter table public.expenses
  add column receipt_path text,
  drop constraint expenses_split_method_known,
  add constraint expenses_split_method_known
    check (split_method in ('equal', 'exact', 'percent', 'shares', 'items')),
  -- The folder is the Plan: the photo of one Plan can never end up in another.
  add constraint expenses_receipt_in_plan
    check (receipt_path ~ ('^' || plan_id::text || '/[0-9a-f-]{36}\.jpg$'));
create unique index expenses_receipt on public.expenses (receipt_path)
  where receipt_path is not null;

-- What was bought, when it is split by item. They do not have to add up to the expense: taxes, tip and
-- discounts are the difference, and follow what each person had.
create table public.expense_items (
  plan_id uuid not null references public.plans (id) on delete cascade,
  expense_id uuid not null,
  -- As they are on the ticket.
  position smallint not null,
  name text not null,
  amount_minor bigint not null,

  primary key (plan_id, expense_id, position),
  constraint expense_items_name_clean check (private.is_clean_line(name, 60)),
  constraint expense_items_amount_in_range check (amount_minor between 1 and 100000000000),
  constraint expense_items_expense
    foreign key (plan_id, expense_id) references public.expenses (plan_id, id) on delete cascade
);

-- Who had each one. Several people share it in equal parts.
create table public.expense_item_members (
  plan_id uuid not null references public.plans (id) on delete cascade,
  expense_id uuid not null,
  position smallint not null,
  member_id uuid not null,

  primary key (plan_id, expense_id, position, member_id),
  constraint expense_item_members_item
    foreign key (plan_id, expense_id, position)
    references public.expense_items (plan_id, expense_id, position) on delete cascade,
  constraint expense_item_members_member
    foreign key (plan_id, member_id) references public.plan_members (plan_id, id)
);
create index expense_item_members_member on public.expense_item_members (plan_id, member_id);

revoke all on public.expense_items, public.expense_item_members from anon, authenticated;
grant select on public.expense_items, public.expense_item_members to authenticated;

alter table public.expense_items enable row level security;
alter table public.expense_item_members enable row level security;

create policy "Members read the items of their Plans"
  on public.expense_items for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

create policy "Members read who had what in their Plans"
  on public.expense_item_members for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

-- The same as before, with numbers of any size: what each person had weighs in millionths of a centavo.
create or replace function private.allocate(total bigint, weights bigint[])
returns bigint[]
language sql
immutable
set search_path = ''
as $$
  with shares as (
    select
      place,
      div(total::numeric * weight, sum(weight) over ()) as part,
      mod(total::numeric * weight, sum(weight) over ()) as rest
    from unnest(weights) with ordinality as item (weight, place)
  ), turns as (
    select
      place, part,
      row_number() over (order by rest desc, place) as turn,
      total - sum(part) over () as leftover
    from shares
  )
  select array_agg((part + case when turn <= leftover then 1 else 0 end)::bigint order by place)
  from turns
$$;

/*
 * The parts of an expense split by item: the whole amount in proportion to what each person had, so
 * that taxes, tip and discounts follow it. What is shared counts in millionths of a centavo, which keeps
 * the extra centavos from always going to the same person. Mirrors src/lib/money/split-items.ts.
 */
create function private.split_by_item(expense public.expenses)
returns table (member_id uuid, amount_minor bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with had as (
    select taken.member_id, sum(div(item.amount_minor::numeric * 1000000, sharers.count)) as weight
    from public.expense_items as item
    join public.expense_item_members as taken using (plan_id, expense_id, position)
    cross join lateral (
      select count(*)
      from public.expense_item_members as sharer
      where sharer.plan_id = item.plan_id and sharer.expense_id = item.expense_id
        and sharer.position = item.position
    ) as sharers
    where item.plan_id = expense.plan_id and item.expense_id = expense.id
    group by taken.member_id
  ), listed as (
    select
      array_agg(member.id order by member.position) as member_ids,
      private.allocate(
        expense.amount_minor, array_agg(had.weight::bigint order by member.position)
      ) as amounts
    from had
    join public.plan_members as member on member.id = had.member_id
  )
  select member_ids[turn], amounts[turn]
  from listed
  cross join lateral generate_subscripts(listed.member_ids, 1) as turn
$$;

drop function private.write_expense_parts(public.expenses, jsonb, jsonb);

/*
 * Saves who paid and how it is split, in place of what there was. The browser says who takes part and
 * with what value (a weight, or the amount when the method is 'exact'), or who had each item; the parts
 * are worked out here.
 */
create function private.write_expense_parts(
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
    if coalesce(jsonb_array_length(items), 0) not between 1 and 100
      or exists (
        select 1
        from jsonb_to_recordset(items) as item (member_ids jsonb)
        where coalesce(jsonb_array_length(item.member_ids), 0) = 0
      )
      or (
        select sum(item.amount_minor) from jsonb_to_recordset(items) as item (amount_minor bigint)
      ) > 100000000000 then
      raise exception 'items_do_not_add_up';
    end if;

    insert into public.expense_items (plan_id, expense_id, position, name, amount_minor)
      select expense.plan_id, expense.id, item.place, item.facts ->> 'name',
          (item.facts ->> 'amount_minor')::bigint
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

-- Everything about an expense that the history compares, with the members in order of arrival.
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
      where item.plan_id = expense.plan_id and item.expense_id = expense.id
      having count(*) > 0
    )
  )
$$;

-- ── The photo of the ticket ─────────────────────────────────────────────────────────────────────

-- Private photos at receipts/<Plan id>/<random>.jpg. The app uploads them already shrunk, and without
-- the place where they were taken.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 500 * 1024, array['image/jpeg']);

-- Members of an open Plan add up to 60 a day. A policy cannot read the table it protects, so this
-- counts as its owner.
create function private.may_add_receipt(path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and exists (
      select 1
      from public.plan_members as me
      join public.plans as plan on plan.id = me.plan_id
      where me.plan_id::text = split_part(path, '/', 1) and me.user_id = (select auth.uid())
        and me.status = 'active' and plan.status = 'active'
    )
    and (
      select count(*)
      from storage.objects
      where bucket_id = 'receipts' and owner_id = (select auth.uid())::text
        and created_at > now() - interval '1 day'
    ) < 60
$$;

-- While it belongs to an expense, nobody does. After that, whoever uploaded it or an admin.
create function private.may_remove_receipt(path text, owner text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.expenses where receipt_path = path)
    and (
      owner = (select auth.uid())::text
      or exists (
        select 1
        from public.plan_members as me
        where me.plan_id::text = split_part(path, '/', 1) and me.user_id = (select auth.uid())
          and me.status = 'active' and me.role = 'admin'
      )
    )
$$;

create policy "Members see the tickets of their Plans"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] in (select id::text from private.my_plan_ids() as id)
  );

create policy "Members add tickets to their open Plans"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and private.may_add_receipt(name));

create policy "Loose tickets are removed by their owner or an admin"
  on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and private.may_remove_receipt(name, owner_id));

create function private.require_receipt(path text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if path is not null and not exists (
    select 1 from storage.objects where bucket_id = 'receipts' and name = path
  ) then
    raise exception 'receipt_not_found';
  end if;
end;
$$;

-- ── Writing an expense ──────────────────────────────────────────────────────────────────────────

-- Both gain the items and the photo. Other arguments make another function, so the old ones go.
drop function public.create_expense(uuid, uuid, text, bigint, date, text, text, jsonb, jsonb, text);
drop function public.update_expense(
  uuid, uuid, integer, text, bigint, date, text, text, jsonb, jsonb, text
);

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
  notes text default null,
  items jsonb default null,
  receipt_path text default null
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
  perform private.require_receipt(receipt_path);

  insert into public.expenses (
      id, plan_id, description, amount_minor, spent_on, category, notes, split_method,
      receipt_path, created_by_member_id
    )
    values (
      expense_id, me.plan_id, create_expense.description, create_expense.amount_minor,
      create_expense.spent_on, create_expense.category, create_expense.notes,
      create_expense.split_method, create_expense.receipt_path, me.id
    )
    returning * into new_expense;
  perform private.write_expense_parts(new_expense, payers, split, items);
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
  notes text default null,
  items jsonb default null,
  receipt_path text default null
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
  if update_expense.receipt_path is distinct from before.receipt_path then
    perform private.require_receipt(update_expense.receipt_path);
  end if;

  update public.expenses as expense
    set description = update_expense.description, amount_minor = update_expense.amount_minor,
        spent_on = update_expense.spent_on, category = update_expense.category,
        notes = update_expense.notes, split_method = update_expense.split_method,
        receipt_path = update_expense.receipt_path, version = before.version + 1
    where expense.id = before.id
    returning * into after;
  perform private.write_expense_parts(after, payers, split, items);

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

-- ── Reading tickets with AI ─────────────────────────────────────────────────────────────────────

-- One row. The panel of the platform will change it.
create table private.scan_settings (
  only_row boolean primary key default true check (only_row),
  is_on boolean not null default true,
  monthly_per_person integer not null default 30 check (monthly_per_person >= 0),
  -- About 0.0025 USD each: in the worst month, 7.50 USD.
  daily_total integer not null default 100 check (daily_total >= 0),
  -- Set when the credit runs out. Once it passes, the next ticket tries again.
  paused_until timestamptz
);
insert into private.scan_settings default values;

-- Each ticket somebody asked to read. Neither the photo nor what it said.
create table private.receipt_scans (
  id uuid primary key default gen_random_uuid(),
  -- Whoever deletes their account leaves only the count.
  user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Null while it is being read.
  outcome text,
  model text,
  input_tokens integer,
  output_tokens integer,

  constraint receipt_scans_outcome_known check (
    outcome in ('read', 'not_a_receipt', 'busy', 'bad_answer', 'out_of_credit', 'misconfigured')
  ),
  constraint receipt_scans_finished check ((outcome is null) = (finished_at is null))
);
create index receipt_scans_person on private.receipt_scans (user_id, created_at);
create index receipt_scans_newest on private.receipt_scans (created_at);

-- What the author of the app has to know. One open alert of each kind, however many times it happens.
create table private.platform_alerts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('scan_out_of_credit', 'scan_misconfigured')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  times integer not null default 1,
  resolved_at timestamptz
);
create unique index platform_alerts_open on private.platform_alerts (kind)
  where resolved_at is null;

revoke all on private.scan_settings, private.receipt_scans, private.platform_alerts
  from anon, authenticated;
alter table private.scan_settings enable row level security;
alter table private.receipt_scans enable row level security;
alter table private.platform_alerts enable row level security;

-- Months and days start at midnight in Mexico, where the people are.
create function private.start_of(unit text)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc(unit, now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City'
$$;

-- What the caller has left this month. Failures that are not theirs do not count, and neither does one
-- that never ended, e.g. because they closed the app: reading takes less than a minute.
create function private.scans_left()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, monthly_per_person - (
    select count(*)
    from private.receipt_scans
    where user_id = (select auth.uid()) and created_at >= private.start_of('month')
      and (
        outcome in ('read', 'not_a_receipt')
        or (outcome is null and created_at > now() - interval '5 minutes')
      )
  ))::integer
  from private.scan_settings
$$;

-- Null when tickets can be read, or why not.
create function private.scan_refusal()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not is_on or paused_until > now() then 'scan_off'
    when (
      select count(*) from private.receipt_scans where created_at >= private.start_of('day')
    ) >= daily_total then 'scans_full_today'
  end
  from private.scan_settings
$$;

create function public.my_scans()
returns table (remaining integer, monthly integer, refusal text)
language sql
stable
security definer
set search_path = ''
as $$
  select private.scans_left(), monthly_per_person, private.scan_refusal()
  from private.scan_settings
$$;

-- Takes one of the caller's scans before anything is sent to the AI. Returns its id.
create function public.start_receipt_scan(plan_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  refusal text;
  scan_id uuid;
begin
  perform private.enter_plan(plan_id);
  -- One at a time per person: two at once would both take the last one.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));

  refusal := private.scan_refusal();
  if refusal is not null then
    raise exception '%', refusal;
  end if;
  if private.scans_left() = 0 then
    raise exception 'scan_limit_reached';
  end if;
  -- Failures are free, so something has to stop somebody from failing all day.
  if (
    select count(*)
    from private.receipt_scans
    where user_id = auth.uid() and created_at > now() - interval '1 hour'
  ) >= 15 then
    raise exception 'too_many_scans';
  end if;

  insert into private.receipt_scans (user_id) values (auth.uid()) returning id into scan_id;
  return scan_id;
end;
$$;

-- How a scan ended. Only the server knows: anybody else could give themselves scans back, or pause
-- them for everybody.
create function public.finish_receipt_scan(
  scan_id uuid,
  outcome text,
  model text default null,
  input_tokens integer default null,
  output_tokens integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update private.receipt_scans as scan
    set outcome = finish_receipt_scan.outcome, finished_at = now(),
        model = finish_receipt_scan.model, input_tokens = finish_receipt_scan.input_tokens,
        output_tokens = finish_receipt_scan.output_tokens
    where scan.id = scan_id and scan.outcome is null;
  if not found then
    return;
  end if;

  if finish_receipt_scan.outcome in ('out_of_credit', 'misconfigured') then
    update private.scan_settings set paused_until = now() + interval '1 hour' where only_row;
    insert into private.platform_alerts (kind)
      values ('scan_' || finish_receipt_scan.outcome)
      on conflict (kind) where resolved_at is null
      do update set times = platform_alerts.times + 1, last_seen_at = now();
  elsif finish_receipt_scan.outcome = 'read' then
    -- It works again.
    update private.platform_alerts set resolved_at = now()
      where resolved_at is null and kind in ('scan_out_of_credit', 'scan_misconfigured');
  end if;
end;
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.split_by_item(public.expenses),
  private.write_expense_parts(public.expenses, jsonb, jsonb, jsonb),
  private.may_add_receipt(text),
  private.may_remove_receipt(text, text),
  private.require_receipt(text),
  private.start_of(text),
  private.scans_left(),
  private.scan_refusal(),
  public.create_expense(
    uuid, uuid, text, bigint, date, text, text, jsonb, jsonb, text, jsonb, text
  ),
  public.update_expense(
    uuid, uuid, integer, text, bigint, date, text, text, jsonb, jsonb, text, jsonb, text
  ),
  public.my_scans(),
  public.start_receipt_scan(uuid),
  public.finish_receipt_scan(uuid, text, text, integer, integer)
from public, anon, authenticated;
grant execute on function
  private.may_add_receipt(text),
  private.may_remove_receipt(text, text),
  public.create_expense(
    uuid, uuid, text, bigint, date, text, text, jsonb, jsonb, text, jsonb, text
  ),
  public.update_expense(
    uuid, uuid, integer, text, bigint, date, text, text, jsonb, jsonb, text, jsonb, text
  ),
  public.my_scans(),
  public.start_receipt_scan(uuid)
to authenticated;
grant execute on function public.finish_receipt_scan(uuid, text, text, integer, integer)
  to service_role;
