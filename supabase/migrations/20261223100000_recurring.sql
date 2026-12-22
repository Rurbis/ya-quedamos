-- Expenses that repeat, and the task that writes them down every morning (SPEC-recurring §5).

-- ── The table ───────────────────────────────────────────────────────────────────────────────────

-- The same as an expense, without the day and the photo: payers, split and items are what
-- create_expense() receives, so writing one down goes through the same rules as a person doing it.
create table public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  description text not null,
  amount_minor bigint not null,
  category text not null,
  notes text,
  split_method text not null,
  payers jsonb not null,
  split jsonb not null,
  items jsonb,
  frequency text not null,
  -- The day that sets the rest: the day of the week, or of the month.
  anchor_on date not null,
  next_on date not null,
  paused_at timestamptz,
  -- 'paused': somebody paused it. The others: the daily task could not write it down.
  pause_reason text,
  created_by_member_id uuid not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint recurring_expenses_description_clean check (private.is_clean_line(description, 60)),
  constraint recurring_expenses_amount_in_range check (amount_minor between 1 and 100000000000),
  -- Mirrors src/lib/expenses/categories.ts.
  constraint recurring_expenses_category_known check (
    category in (
      'food', 'groceries', 'transport', 'fuel', 'lodging', 'fun', 'services', 'rent', 'shopping',
      'health', 'other'
    )
  ),
  constraint recurring_expenses_notes_clean check (
    char_length(notes) between 1 and 500
    and notes !~ '^\s|\s$|[\u0001-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]'
  ),
  constraint recurring_expenses_split_method_known
    check (split_method in ('equal', 'exact', 'percent', 'shares', 'items')),
  -- Mirrors src/lib/recurring/schedule.ts.
  constraint recurring_expenses_frequency_known
    check (frequency in ('weekly', 'fortnightly', 'monthly')),
  constraint recurring_expenses_paused_with_reason
    check ((paused_at is null) = (pause_reason is null)),
  constraint recurring_expenses_pause_reason_known
    check (pause_reason in ('paused', 'member_gone', 'plan_archived', 'failed')),
  constraint recurring_expenses_creator_in_plan
    foreign key (plan_id, created_by_member_id) references public.plan_members (plan_id, id),
  constraint recurring_expenses_in_plan unique (plan_id, id)
);
create index recurring_expenses_due on public.recurring_expenses (next_on)
  where paused_at is null;
create index recurring_expenses_of_plan on public.recurring_expenses (plan_id, created_at);

create trigger recurring_expenses_touch_updated_at
  before update on public.recurring_expenses
  for each row execute function private.touch_updated_at();

-- Which one it came from. Deleting that one leaves the expenses, without it.
alter table public.expenses
  add column recurring_id uuid,
  add constraint expenses_recurring_in_plan
    foreign key (plan_id, recurring_id) references public.recurring_expenses (plan_id, id)
    on delete set null (recurring_id);
create index expenses_recurring on public.expenses (recurring_id) where recurring_id is not null;

revoke all on public.recurring_expenses from anon, authenticated;
grant select on public.recurring_expenses to authenticated;
alter table public.recurring_expenses enable row level security;

create policy "Members read the recurring expenses of their Plans"
  on public.recurring_expenses for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

-- ── The days it is due ──────────────────────────────────────────────────────────────────────────

-- The app runs on the time of central Mexico, which has not changed with the seasons since 2022.
create function private.today_in_mexico()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Mexico_City')::date
$$;

/*
 * The first day after `after` on which it is due. Mirrors nextOccurrence() in
 * src/lib/recurring/schedule.ts, with the same cases in both tests.
 * - weekly: the same day of the week as the anchor;
 * - fortnightly: the 15th and the last day of each month;
 * - monthly: the day of the month of the anchor, or the last day when a month is shorter.
 */
create function private.next_occurrence(frequency text, anchor date, after date)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  month_start constant date := date_trunc('month', after)::date;
  next_month constant date := (month_start + interval '1 month')::date;
  month_end constant date := next_month - 1;
  day_of_month constant integer := extract(day from anchor)::integer;
  candidate date;
begin
  if frequency = 'weekly' then
    return after + 1 + ((anchor - after - 1) % 7 + 7) % 7;
  elsif frequency = 'fortnightly' then
    if after < month_start + 14 then
      return month_start + 14;
    elsif after < month_end then
      return month_end;
    end if;
    return next_month + 14;
  elsif frequency = 'monthly' then
    candidate := month_start + least(day_of_month, month_end - month_start + 1) - 1;
    if candidate > after then
      return candidate;
    end if;
    return next_month
      + least(day_of_month, ((next_month + interval '1 month')::date - next_month)) - 1;
  end if;
  raise exception 'frequency_unknown';
end;
$$;

-- ── Checking one without writing it down ────────────────────────────────────────────────────────

/*
 * Writes an expense like it inside a subtransaction and undoes it: the same rules as writing it down,
 * with the members that are in the Plan today. Raises the error that the expense would raise.
 */
create function private.check_recurring_parts(template public.recurring_expenses)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  probe public.expenses;
begin
  begin
    insert into public.expenses (
        id, plan_id, description, amount_minor, spent_on, category, notes, split_method,
        created_by_member_id
      )
      values (
        gen_random_uuid(), template.plan_id, template.description, template.amount_minor,
        private.today_in_mexico(), template.category, template.notes, template.split_method,
        template.created_by_member_id
      )
      returning * into probe;
    perform private.write_expense_parts(probe, template.payers, template.split, template.items);
    -- Only an error undoes a subtransaction: this one means that everything added up.
    raise exception using errcode = 'YQ000';
  exception
    when sqlstate 'YQ000' then
      null;
  end;
end;
$$;

-- One of the caller's Plan that the caller may change: their own, or any for an admin.
create function private.find_own_recurring(me public.plan_members, recurring uuid)
returns public.recurring_expenses
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_one public.recurring_expenses;
begin
  select * into found_one
    from public.recurring_expenses
    where plan_id = me.plan_id and id = recurring
    for update;
  if found_one.id is null then
    raise exception 'recurring_not_found';
  end if;
  if found_one.created_by_member_id <> me.id and me.role <> 'admin' then
    raise exception 'not_your_recurring';
  end if;
  return found_one;
end;
$$;

-- ── Writing an expense, now with how it repeats ─────────────────────────────────────────────────

-- One more argument makes another function, so the old one goes.
drop function public.create_expense(
  uuid, uuid, text, bigint, date, text, text, jsonb, jsonb, text, jsonb, text
);

-- With `repeats`, this expense is the first one and the next ones are written down on their own.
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
  receipt_path text default null,
  repeats text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  new_expense public.expenses;
  template public.recurring_expenses;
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

  if repeats is not null then
    if (select count(*) from public.recurring_expenses as kept where kept.plan_id = me.plan_id)
      >= 20 then
      raise exception 'too_many_recurring';
    end if;
    insert into public.recurring_expenses (
        plan_id, description, amount_minor, category, notes, split_method, payers, split, items,
        frequency, anchor_on, next_on, created_by_member_id
      )
      values (
        me.plan_id, create_expense.description, create_expense.amount_minor,
        create_expense.category, create_expense.notes, create_expense.split_method,
        create_expense.payers, create_expense.split,
        case when create_expense.split_method = 'items' then create_expense.items end,
        repeats, create_expense.spent_on,
        -- Never the ones before today: those were already written down, or not, by hand.
        private.next_occurrence(
          repeats, create_expense.spent_on,
          greatest(create_expense.spent_on, private.today_in_mexico())
        ),
        me.id
      )
      returning * into template;
  end if;

  insert into public.expenses (
      id, plan_id, description, amount_minor, spent_on, category, notes, split_method,
      receipt_path, created_by_member_id, recurring_id
    )
    values (
      expense_id, me.plan_id, create_expense.description, create_expense.amount_minor,
      create_expense.spent_on, create_expense.category, create_expense.notes,
      create_expense.split_method, create_expense.receipt_path, me.id, template.id
    )
    returning * into new_expense;
  perform private.write_expense_parts(new_expense, payers, split, items);
  perform private.log_activity(
    me, 'expense.created', 'expense', new_expense.id,
    jsonb_build_object(
      'description', new_expense.description, 'amount_minor', new_expense.amount_minor
    )
  );
  if template.id is not null then
    perform private.log_activity(
      me, 'recurring.created', 'recurring', template.id,
      jsonb_build_object(
        'description', template.description, 'amount_minor', template.amount_minor,
        'frequency', template.frequency
      )
    );
  end if;
end;
$$;

-- ── Changing one ────────────────────────────────────────────────────────────────────────────────

/*
 * Changes the ones still to come; the ones already written down stay as they are. `next_on` is the
 * next time it is due: it becomes the day that sets the rest. version is the one on the screen.
 */
create function public.update_recurring_expense(
  plan_id uuid,
  recurring_id uuid,
  version integer,
  description text,
  amount_minor bigint,
  category text,
  split_method text,
  payers jsonb,
  split jsonb,
  frequency text,
  next_on date,
  notes text default null,
  items jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  before constant public.recurring_expenses := private.find_own_recurring(me, recurring_id);
  after public.recurring_expenses;
begin
  if before.version is distinct from update_recurring_expense.version then
    raise exception 'recurring_changed';
  end if;
  if next_on is null or next_on <= private.today_in_mexico()
    or next_on > private.today_in_mexico() + 366 then
    raise exception 'next_day_out_of_range';
  end if;

  update public.recurring_expenses as kept
    set description = update_recurring_expense.description,
        amount_minor = update_recurring_expense.amount_minor,
        category = update_recurring_expense.category,
        notes = update_recurring_expense.notes,
        split_method = update_recurring_expense.split_method,
        payers = update_recurring_expense.payers,
        split = update_recurring_expense.split,
        items = case
          when update_recurring_expense.split_method = 'items' then update_recurring_expense.items
        end,
        frequency = update_recurring_expense.frequency,
        anchor_on = update_recurring_expense.next_on,
        -- The first day on or after the chosen one: the 15th or the last, every fortnight.
        next_on = private.next_occurrence(
          update_recurring_expense.frequency, update_recurring_expense.next_on,
          update_recurring_expense.next_on - 1
        ),
        version = before.version + 1
    where kept.id = before.id
    returning * into after;
  perform private.check_recurring_parts(after);
  perform private.log_activity(
    me, 'recurring.updated', 'recurring', after.id,
    jsonb_build_object(
      'description', after.description, 'amount_minor', after.amount_minor,
      'frequency', after.frequency
    )
  );
end;
$$;

create function public.pause_recurring_expense(plan_id uuid, recurring_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  kept constant public.recurring_expenses := private.find_own_recurring(me, recurring_id);
begin
  if kept.paused_at is not null then
    return;
  end if;
  update public.recurring_expenses as target
    set paused_at = now(), pause_reason = 'paused', version = kept.version + 1
    where target.id = kept.id;
  perform private.log_activity(
    me, 'recurring.paused', 'recurring', kept.id,
    jsonb_build_object('description', kept.description)
  );
end;
$$;

-- The ones it missed while paused are not written down: the next one is the first after today.
create function public.resume_recurring_expense(plan_id uuid, recurring_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  kept constant public.recurring_expenses := private.find_own_recurring(me, recurring_id);
begin
  if kept.paused_at is null then
    return;
  end if;
  -- Somebody who left would stop it again tomorrow: better to say it now.
  perform private.check_recurring_parts(kept);
  update public.recurring_expenses as target
    set paused_at = null, pause_reason = null, version = kept.version + 1,
        next_on = private.next_occurrence(
          kept.frequency, kept.anchor_on, private.today_in_mexico()
        )
    where target.id = kept.id;
  perform private.log_activity(
    me, 'recurring.resumed', 'recurring', kept.id,
    jsonb_build_object('description', kept.description)
  );
end;
$$;

-- It stops repeating. The expenses already written down stay.
create function public.delete_recurring_expense(plan_id uuid, recurring_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  kept constant public.recurring_expenses := private.find_own_recurring(me, recurring_id);
begin
  delete from public.recurring_expenses as target where target.id = kept.id;
  perform private.log_activity(
    me, 'recurring.deleted', 'recurring', kept.id,
    jsonb_build_object('description', kept.description)
  );
end;
$$;

-- ── The daily task ──────────────────────────────────────────────────────────────────────────────

/*
 * What the Worker runs every morning with the secret key (SPEC-recurring §6). Each recurring expense
 * that is due is written down for every day it missed, up to 12 at a time, in its own subtransaction:
 * one that cannot be written down is paused with the reason, and the others go on. Locked rows are
 * skipped, so two runs at once never write the same day twice.
 *
 * Answers how many it wrote down and paused, and the photos of tickets that belong to no expense,
 * not even one in the trash, for the Worker to delete: the database cannot delete files.
 */
create function public.run_daily_tasks()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  today constant date := private.today_in_mexico();
  template public.recurring_expenses;
  new_expense public.expenses;
  times integer;
  created integer := 0;
  stopped integer := 0;
  reason text;
  loose text[];
begin
  for template in
    select *
    from public.recurring_expenses
    where paused_at is null and next_on <= today
    order by next_on, id
    for update skip locked
  loop
    begin
      if (select status from public.plans where id = template.plan_id) <> 'active' then
        raise exception 'plan_archived';
      end if;
      times := 0;
      while template.next_on <= today and times < 12 loop
        insert into public.expenses (
            id, plan_id, description, amount_minor, spent_on, category, notes, split_method,
            created_by_member_id, recurring_id
          )
          values (
            gen_random_uuid(), template.plan_id, template.description, template.amount_minor,
            template.next_on, template.category, template.notes, template.split_method,
            template.created_by_member_id, template.id
          )
          returning * into new_expense;
        perform private.write_expense_parts(
          new_expense, template.payers, template.split, template.items
        );
        -- Nobody in particular wrote it down: the app did.
        insert into public.activity_log (
            plan_id, actor_member_id, action, entity_type, entity_id, changes
          )
          values (
            template.plan_id, null, 'recurring.ran', 'expense', new_expense.id,
            jsonb_build_object(
              'description', new_expense.description,
              'amount_minor', new_expense.amount_minor,
              'frequency', template.frequency
            )
          );
        times := times + 1;
        template.next_on := private.next_occurrence(
          template.frequency, template.anchor_on, template.next_on
        );
      end loop;
      update public.recurring_expenses set next_on = template.next_on where id = template.id;
      update public.plans set last_activity_at = now() where id = template.plan_id;
      created := created + times;
    exception
      when others then
        reason := case sqlerrm
          when 'member_not_found' then 'member_gone'
          when 'plan_archived' then 'plan_archived'
          else 'failed'
        end;
        if reason = 'failed' then
          raise warning 'recurring % could not be written down: %', template.id, sqlstate;
        end if;
        update public.recurring_expenses
          set paused_at = now(), pause_reason = reason, version = version + 1
          where id = template.id;
        insert into public.activity_log (
            plan_id, actor_member_id, action, entity_type, entity_id, changes
          )
          values (
            template.plan_id, null, 'recurring.stopped', 'recurring', template.id,
            jsonb_build_object('description', template.description, 'reason', reason)
          );
        stopped := stopped + 1;
    end;
  end loop;

  -- A day of margin: a photo is uploaded right before the expense that keeps it is saved.
  select coalesce(array_agg(photo.name order by photo.created_at), '{}')
    into loose
    from (
      select object.name, object.created_at
      from storage.objects as object
      where object.bucket_id = 'receipts' and object.created_at < now() - interval '1 day'
        and not exists (
          select 1 from public.expenses as expense where expense.receipt_path = object.name
        )
      order by object.created_at
      limit 1000
    ) as photo;

  return jsonb_build_object('created', created, 'paused', stopped, 'receipts', to_jsonb(loose));
end;
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.today_in_mexico(),
  private.next_occurrence(text, date, date),
  private.check_recurring_parts(public.recurring_expenses),
  private.find_own_recurring(public.plan_members, uuid),
  public.create_expense(
    uuid, uuid, text, bigint, date, text, text, jsonb, jsonb, text, jsonb, text, text
  ),
  public.update_recurring_expense(
    uuid, uuid, integer, text, bigint, text, text, jsonb, jsonb, text, date, text, jsonb
  ),
  public.pause_recurring_expense(uuid, uuid),
  public.resume_recurring_expense(uuid, uuid),
  public.delete_recurring_expense(uuid, uuid),
  public.run_daily_tasks()
from public, anon, authenticated;
grant execute on function
  public.create_expense(
    uuid, uuid, text, bigint, date, text, text, jsonb, jsonb, text, jsonb, text, text
  ),
  public.update_recurring_expense(
    uuid, uuid, integer, text, bigint, text, text, jsonb, jsonb, text, date, text, jsonb
  ),
  public.pause_recurring_expense(uuid, uuid),
  public.resume_recurring_expense(uuid, uuid),
  public.delete_recurring_expense(uuid, uuid)
to authenticated;
grant execute on function public.run_daily_tasks() to service_role;
