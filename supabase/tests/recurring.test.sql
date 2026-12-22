begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;

-- Ana creates the Plan, Luis and Sofía are in it, Beto is a stranger with a Plan of his own.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'sofia@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com');
update public.profiles set display_name = case id
    when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
    when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
    when 'cccccccc-0000-4000-8000-000000000003' then 'Sofía'
    when 'dddddddd-0000-4000-8000-000000000004' then 'Beto'
  end;

-- Today, as the daily task sees it.
select set_config('test.today', private.today_in_mexico()::text, true);
create function pg_temp.today() returns date language sql stable as $$
  select current_setting('test.today')::date
$$;
create function pg_temp.person(who text) returns uuid language sql immutable as $$
  select (case who
    when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
    when 'luis' then 'bbbbbbbb-0000-4000-8000-000000000002'
    when 'sofia' then 'cccccccc-0000-4000-8000-000000000003'
    when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
  end)::uuid
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', pg_temp.person(who))::text, true)
$$;
create function pg_temp.plan_of(name text) returns uuid language sql security definer as $$
  select id from public.plans where plans.name = plan_of.name
$$;
create function pg_temp.member(who text, in_plan text default 'Depa') returns uuid
language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.plan_of(in_plan) and display_name = who
$$;
create function pg_temp.expense(number integer) returns uuid language sql immutable as $$
  select ('eeeeeeee-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid
$$;
-- Equal parts between these people, as the browser sends them.
create function pg_temp.among(names text[], in_plan text default 'Depa') returns jsonb
language sql as $$
  select jsonb_agg(jsonb_build_object('member_id', pg_temp.member(name, in_plan), 'value', 1))
  from unnest(names) as name
$$;
-- Ana pays it all and it is split between `names`.
create function pg_temp.add(
  number integer, description text, amount bigint, repeats text, day date default null,
  names text[] default array['Ana', 'Luis', 'Sofía'], in_plan text default 'Depa',
  payer text default 'Ana'
) returns void language sql as $$
  select public.create_expense(
    pg_temp.plan_of(in_plan), pg_temp.expense(number), description, amount,
    coalesce(day, pg_temp.today()), 'rent', 'equal',
    jsonb_build_array(jsonb_build_object('member_id', pg_temp.member(payer, in_plan), 'amount_minor', amount)),
    pg_temp.among(names, in_plan), repeats => repeats)
$$;
create function pg_temp.recurring(description text) returns public.recurring_expenses
language sql security definer as $$
  select * from public.recurring_expenses where recurring_expenses.description = recurring.description
$$;
create function pg_temp.edit(
  description text, version integer, amount bigint, frequency text, next_on date,
  names text[] default array['Ana', 'Luis', 'Sofía']
) returns void language sql as $$
  select public.update_recurring_expense(
    pg_temp.plan_of('Depa'), (pg_temp.recurring(description)).id, version, description, amount, 'rent',
    'equal', jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', amount)),
    pg_temp.among(names), frequency, next_on)
$$;
-- What the daily task wrote down from one of them, by day.
create function pg_temp.written(description text) returns date[] language sql security definer as $$
  select coalesce(array_agg(spent_on order by spent_on), '{}') from public.expenses
  where recurring_id = (pg_temp.recurring(written.description)).id and id <> all (array[
    pg_temp.expense(1), pg_temp.expense(2), pg_temp.expense(3), pg_temp.expense(4), pg_temp.expense(5)
  ])
$$;
create function pg_temp.last_action() returns text language sql security definer as $$
  select action || ':' || coalesce(changes ->> 'reason', changes ->> 'description')
  from public.activity_log order by id desc limit 1
$$;
create function pg_temp.run() returns jsonb language sql as $$
  select public.run_daily_tasks()
$$;
grant execute on all functions in schema pg_temp to authenticated, service_role;

set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
select public.create_plan('Viaje', '🧳', 'MXN');
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position) values
  (pg_temp.plan_of('Depa'), pg_temp.person('luis'), 'Luis', 'member', 1),
  (pg_temp.plan_of('Depa'), pg_temp.person('sofia'), 'Sofía', 'member', 2);
set local role authenticated;
select pg_temp.act_as('beto');
select public.create_plan('Otro', '🏢', 'MXN');

-- ── The days it is due ──────────────────────────────────────────────────────────────────────────
-- The same cases as src/lib/recurring/schedule.test.ts: the browser shows what the database does.

reset role;
select is(private.next_occurrence(frequency, anchor, after), due, frequency || ' after ' || after || ': ' || due)
from (values
  ('weekly', date '2026-12-21', date '2026-12-21', date '2026-12-28'),
  ('weekly', date '2026-12-21', date '2026-12-27', date '2026-12-28'),
  ('weekly', date '2026-12-21', date '2026-12-28', date '2027-01-04'),
  ('weekly', date '2026-12-23', date '2026-12-21', date '2026-12-23'),
  ('fortnightly', date '2026-12-01', date '2026-12-14', date '2026-12-15'),
  ('fortnightly', date '2026-12-01', date '2026-12-15', date '2026-12-31'),
  ('fortnightly', date '2026-12-01', date '2026-12-31', date '2027-01-15'),
  ('fortnightly', date '2026-12-01', date '2027-02-27', date '2027-02-28'),
  ('fortnightly', date '2026-12-01', date '2027-02-28', date '2027-03-15'),
  ('monthly', date '2026-12-21', date '2026-12-20', date '2026-12-21'),
  ('monthly', date '2026-12-21', date '2026-12-21', date '2027-01-21'),
  ('monthly', date '2026-01-31', date '2026-01-31', date '2026-02-28'),
  ('monthly', date '2026-01-31', date '2026-02-28', date '2026-03-31'),
  ('monthly', date '2024-01-31', date '2024-02-01', date '2024-02-29'),
  ('monthly', date '2026-03-30', date '2026-04-30', date '2026-05-30')
) as cases (frequency, anchor, after, due);

-- ── Creating one ────────────────────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('ana');
select lives_ok($$ select pg_temp.add(1, 'Renta', 900000, 'monthly') $$, 'an expense can repeat every month');
reset role;
select is(
  (select recurring_id from public.expenses where id = pg_temp.expense(1)), (pg_temp.recurring('Renta')).id,
  'the expense is the first one'
);
select is((pg_temp.recurring('Renta')).anchor_on, pg_temp.today(), 'its day sets the rest');
select is(
  (pg_temp.recurring('Renta')).next_on, private.next_occurrence('monthly', pg_temp.today(), pg_temp.today()),
  'the next one is next month'
);
select is(pg_temp.last_action(), 'recurring.created:Renta', 'the history says it');

set local role authenticated;
select pg_temp.act_as('ana');
select lives_ok(
  $$ select pg_temp.add(2, 'Internet', 60000, 'weekly', pg_temp.today() - 40) $$, 'it can start in the past'
);
select ok((pg_temp.recurring('Internet')).next_on > pg_temp.today(), 'without writing down the ones before today');
select throws_ok(
  $$ select pg_temp.add(3, 'Agua', 30000, 'daily') $$, 'P0001', 'frequency_unknown',
  'only weekly, fortnightly or monthly'
);
select is_empty($$ select 1 from public.expenses where id = pg_temp.expense(3) $$, 'and then nothing is saved');
select lives_ok($$ select pg_temp.add(3, 'Luz', 45000, null) $$, 'an expense still does not have to repeat');
select is((select recurring_id from public.expenses where id = pg_temp.expense(3)), null, 'and stays alone');

select pg_temp.act_as('luis');
select lives_ok($$ select pg_temp.add(4, 'Gimnasio', 50000, 'fortnightly', payer => 'Luis') $$, 'any member can');

-- Twenty at most in a Plan.
select pg_temp.act_as('ana');
select pg_temp.add(100 + turn, 'Cuota ' || turn, 1000, 'weekly', names => array['Ana'], in_plan => 'Viaje')
  from generate_series(1, 20) as turn;
select throws_ok(
  $$ select pg_temp.add(200, 'Una más', 1000, 'weekly', names => array['Ana'], in_plan => 'Viaje') $$,
  'P0001', 'too_many_recurring', 'twenty is the most in a Plan'
);

-- ── Who sees and changes them ───────────────────────────────────────────────────────────────────

select pg_temp.act_as('luis');
select is(
  (select count(*) from public.recurring_expenses where plan_id = pg_temp.plan_of('Depa')), 3::bigint,
  'members see the ones of their Plan'
);
select pg_temp.act_as('beto');
select is_empty('select 1 from public.recurring_expenses where plan_id <> pg_temp.plan_of(''Otro'')', 'strangers do not');
select throws_ok(
  format('select public.pause_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Renta')).id),
  'P0001', 'plan_not_found', 'nor can they pause them'
);
set local role anon;
select throws_ok('select 1 from public.recurring_expenses', '42501', null, 'without a session nothing is read');
set local role authenticated;

select pg_temp.act_as('luis');
select throws_ok(
  format('select public.pause_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Renta')).id),
  'P0001', 'not_your_recurring', 'a member cannot pause the one of somebody else'
);
select lives_ok(
  format('select public.pause_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Gimnasio')).id),
  'but can pause their own'
);
select pg_temp.act_as('ana');
select lives_ok(
  format('select public.resume_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Gimnasio')).id),
  'and an admin can resume any'
);
select throws_ok('select pg_temp.run()', '42501', null, 'nobody with a session runs the daily task');

-- ── Pausing and resuming ────────────────────────────────────────────────────────────────────────

select lives_ok(
  format('select public.pause_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Internet')).id),
  'Ana pauses one'
);
select is((pg_temp.recurring('Internet')).pause_reason, 'paused', 'it says somebody paused it');
select is(pg_temp.last_action(), 'recurring.paused:Internet', 'and so does the history');
select lives_ok(
  format('select public.pause_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Internet')).id),
  'pausing it again changes nothing'
);
reset role;
update public.recurring_expenses set next_on = pg_temp.today() - 7 where description = 'Internet';
set local role service_role;
select is((pg_temp.run() ->> 'created')::integer, 0, 'while paused, nothing is written down');
set local role authenticated;
select pg_temp.act_as('ana');
select lives_ok(
  format('select public.resume_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Internet')).id),
  'Ana resumes it'
);
reset role;
select is(
  (pg_temp.recurring('Internet')).next_on,
  private.next_occurrence('weekly', (pg_temp.recurring('Internet')).anchor_on, pg_temp.today()),
  'from the next day it is due after today: the ones it missed are not written down'
);
select is(pg_temp.written('Internet'), '{}', 'not even the one before');

-- ── Changing one ────────────────────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('ana');
select throws_ok(
  $$ select pg_temp.edit('Renta', 7, 950000, 'monthly', pg_temp.today() + 5) $$,
  'P0001', 'recurring_changed', 'only from the version on the screen'
);
select throws_ok(
  $$ select pg_temp.edit('Renta', 1, 950000, 'monthly', pg_temp.today()) $$,
  'P0001', 'next_day_out_of_range', 'the next time is after today'
);
select throws_ok(
  format(
    $$ select public.update_recurring_expense(%L, %L, 1, 'Renta', 950000, 'rent', 'equal', %L, %L, 'monthly', %L) $$,
    pg_temp.plan_of('Depa'), (pg_temp.recurring('Renta')).id,
    jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 900000)),
    pg_temp.among(array['Ana']), pg_temp.today() + 5
  ),
  'P0001', 'payers_do_not_add_up', 'with the same rules as an expense'
);
select throws_ok(
  format(
    $$ select public.update_recurring_expense(%L, %L, 1, 'Renta', 950000, 'rent', 'equal', %L, %L, 'monthly', %L) $$,
    pg_temp.plan_of('Depa'), (pg_temp.recurring('Renta')).id,
    jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 950000)),
    pg_temp.among(array['Beto'], 'Otro'), pg_temp.today() + 5
  ),
  'P0001', 'member_not_found', 'and nobody from outside the Plan'
);
select is((pg_temp.recurring('Renta')).amount_minor, 900000::bigint, 'a refused change leaves it as it was');
select lives_ok(
  $$ select pg_temp.edit('Renta', 1, 950000, 'monthly', pg_temp.today() + 5, array['Ana', 'Luis']) $$,
  'Ana changes the amount, who takes part and the day'
);
select is((pg_temp.recurring('Renta')).next_on, pg_temp.today() + 5, 'the next one is on the chosen day');
select is((pg_temp.recurring('Renta')).anchor_on, pg_temp.today() + 5, 'which now sets the rest');
reset role;
select is(
  (select amount_minor from public.expenses where id = pg_temp.expense(1)), 900000::bigint,
  'the ones already written down stay as they were'
);
select is(pg_temp.last_action(), 'recurring.updated:Renta', 'the history says it');
set local role authenticated;
select pg_temp.act_as('ana');
select lives_ok(
  $$ select pg_temp.edit('Renta', 2, 950000, 'fortnightly',
       (date_trunc('month', pg_temp.today() + 40)::date + 9), array['Ana', 'Luis']) $$,
  'every fortnight from the 10th'
);
select is(
  (pg_temp.recurring('Renta')).next_on, date_trunc('month', pg_temp.today() + 40)::date + 14,
  'starts on the 15th'
);

-- ── The daily task ──────────────────────────────────────────────────────────────────────────────

reset role;
update public.recurring_expenses
  set next_on = pg_temp.today() - 14, anchor_on = pg_temp.today() - 14, frequency = 'weekly'
  where description = 'Renta';
set local role service_role;
select is((pg_temp.run() ->> 'created')::integer, 3, 'it writes down every day it missed');
reset role;
select is(
  pg_temp.written('Renta'), array[pg_temp.today() - 14, pg_temp.today() - 7, pg_temp.today()],
  'each one with its day'
);
select is((pg_temp.recurring('Renta')).next_on, pg_temp.today() + 7, 'and moves on to the next');
select is(
  (select jsonb_object_agg(member.display_name, part.amount_minor)
     from public.expense_splits as part join public.plan_members as member on member.id = part.member_id
     join public.expenses as expense on expense.id = part.expense_id
     where expense.recurring_id = (pg_temp.recurring('Renta')).id and expense.spent_on = pg_temp.today()
       and expense.id <> pg_temp.expense(1)),
  '{"Ana": 475000, "Luis": 475000}', 'split the way it says'
);
select is(
  (select created_by_member_id from public.expenses
     where recurring_id = (pg_temp.recurring('Renta')).id and spent_on = pg_temp.today()
       and id <> pg_temp.expense(1)),
  pg_temp.member('Ana'), 'added by whoever made it repeat'
);
select is(
  (select count(*) from public.activity_log where action = 'recurring.ran' and actor_member_id is null),
  3::bigint, 'and the history says that it was written down on its own'
);
set local role service_role;
select is((pg_temp.run() ->> 'created')::integer, 0, 'running twice writes down nothing more');

reset role;
update public.recurring_expenses set next_on = pg_temp.today() - 98 where description = 'Renta';
set local role service_role;
select is((pg_temp.run() ->> 'created')::integer, 12, 'after a long time, twelve at a time');
select is((pg_temp.run() ->> 'created')::integer, 3, 'and the rest the next time');

-- Sofía leaves: the gym is split with her, so it stops instead of charging the others.
reset role;
update public.plan_members set status = 'left' where id = pg_temp.member('Sofía');
update public.recurring_expenses set next_on = pg_temp.today() where description = 'Gimnasio';
set local role service_role;
select is(pg_temp.run() - 'receipts', '{"created": 0, "paused": 1}', 'it stops when somebody is gone');
reset role;
select is((pg_temp.recurring('Gimnasio')).pause_reason, 'member_gone', 'and says why');
select is(pg_temp.last_action(), 'recurring.stopped:member_gone', 'in the history too');
select is(pg_temp.written('Gimnasio'), '{}', 'without writing anything down');
set local role authenticated;
select pg_temp.act_as('luis');
select throws_ok(
  format('select public.resume_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Gimnasio')).id),
  'P0001', 'member_not_found', 'it cannot be resumed until it is changed'
);

-- Beto archives his Plan with one due.
select pg_temp.act_as('beto');
select public.create_expense(
  pg_temp.plan_of('Otro'), pg_temp.expense(5), 'Mantenimiento', 20000, pg_temp.today(), 'services', 'equal',
  jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Beto', 'Otro'), 'amount_minor', 20000)),
  pg_temp.among(array['Beto'], 'Otro'), repeats => 'monthly'
);
select public.archive_plan(pg_temp.plan_of('Otro'));
reset role;
update public.recurring_expenses set next_on = pg_temp.today() where description = 'Mantenimiento';
set local role service_role;
select is((pg_temp.run() ->> 'paused')::integer, 1, 'an archived Plan writes nothing down');
reset role;
select is((pg_temp.recurring('Mantenimiento')).pause_reason, 'plan_archived', 'and it says why');

-- ── Deleting one ────────────────────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('ana');
select lives_ok(
  format('select public.delete_recurring_expense(%L, %L)', pg_temp.plan_of('Depa'), (pg_temp.recurring('Renta')).id),
  'Ana deletes one'
);
reset role;
select is((pg_temp.recurring('Renta')).id, null, 'it stops repeating');
select is(
  (select count(*) from public.expenses where plan_id = pg_temp.plan_of('Depa') and description = 'Renta'),
  19::bigint, 'the expenses it wrote down stay'
);
select is(
  (select recurring_id from public.expenses where id = pg_temp.expense(1)), null, 'without it'
);
select is(pg_temp.last_action(), 'recurring.deleted:Renta', 'and the history says it');

-- ── Loose photos ────────────────────────────────────────────────────────────────────────────────

create function pg_temp.photo(number integer) returns text language sql as $$
  select pg_temp.plan_of('Depa') || '/ffffffff-0000-4000-8000-' || lpad(number::text, 12, '0') || '.jpg'
$$;
grant execute on function pg_temp.photo(integer) to authenticated, service_role;
insert into storage.objects (bucket_id, name, owner_id) values
  ('receipts', pg_temp.photo(1), pg_temp.person('ana')::text),
  ('receipts', pg_temp.photo(2), pg_temp.person('ana')::text),
  ('receipts', pg_temp.photo(3), pg_temp.person('ana')::text),
  ('receipts', pg_temp.photo(4), pg_temp.person('ana')::text);
set local role authenticated;
select pg_temp.act_as('ana');
select public.create_expense(
  pg_temp.plan_of('Depa'), pg_temp.expense(10), 'Súper', 10000, pg_temp.today(), 'groceries', 'equal',
  jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 10000)),
  pg_temp.among(array['Ana']), receipt_path => pg_temp.photo(2)
);
select public.create_expense(
  pg_temp.plan_of('Depa'), pg_temp.expense(11), 'Farmacia', 10000, pg_temp.today(), 'health', 'equal',
  jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 10000)),
  pg_temp.among(array['Ana']), receipt_path => pg_temp.photo(3)
);
select public.delete_expense(pg_temp.plan_of('Depa'), pg_temp.expense(11));
reset role;
update storage.objects set created_at = now() - interval '2 days'
  where name in (pg_temp.photo(1), pg_temp.photo(2), pg_temp.photo(3));
set local role service_role;
select set_config('test.loose', (pg_temp.run() -> 'receipts')::text, true);
reset role;
-- Others may be there too: the end-to-end tests leave photos of Plans they deleted.
select ok(current_setting('test.loose')::jsonb ? pg_temp.photo(1), 'an old photo of no expense is loose');
select ok(
  not current_setting('test.loose')::jsonb ?| array[pg_temp.photo(2), pg_temp.photo(3), pg_temp.photo(4)],
  'not one in use, in the trash, or just uploaded'
);

-- ── Deleting the Plan ───────────────────────────────────────────────────────────────────────────

select lives_ok($$ delete from public.plans where name = 'Depa' $$, 'a Plan goes with its recurring expenses');
select is_empty(
  $$ select 1 from public.recurring_expenses where description in ('Internet', 'Gimnasio') $$,
  'without leaving any behind'
);

select * from finish();
rollback;
