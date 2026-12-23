begin;
create extension if not exists pgtap with schema extensions;
select plan(111);

-- The end-to-end tests leave Plans in the same database. The rollback brings them back.
delete from public.plans;

-- Ana creates the Plan, Luis and Sofía are in it, Abuela has no account, Beto is a stranger.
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

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated',
    'sub', case person
      when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
      when 'luis' then 'bbbbbbbb-0000-4000-8000-000000000002'
      when 'sofia' then 'cccccccc-0000-4000-8000-000000000003'
      when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
    end)::text, true)
$$;
create function pg_temp.plan_of(name text) returns uuid language sql security definer as $$
  select id from public.plans where plans.name = plan_of.name
$$;
create function pg_temp.member(who text, in_plan text default 'Playa') returns uuid
language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.plan_of(in_plan) and display_name = who
$$;
-- Expenses by number: pg_temp.expense(7) is always the same one.
create function pg_temp.expense(number integer) returns uuid language sql immutable as $$
  select ('eeeeeeee-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid
$$;
-- pg_temp.paid('{"Ana": 900}') and pg_temp.split('{"Ana": 1, "Luis": 1}'), as the browser sends them.
create function pg_temp.paid(people jsonb) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('member_id', pg_temp.member(key), 'amount_minor', value))
  from jsonb_each(people)
$$;
create function pg_temp.split(people jsonb) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('member_id', pg_temp.member(key), 'value', value))
  from jsonb_each(people)
$$;
create function pg_temp.add(
  number integer, amount bigint, payers jsonb, split jsonb, method text default 'equal',
  description text default 'Tacos', spent_on date default current_date, category text default 'food',
  notes text default null
) returns void language sql as $$
  select public.create_expense(
    pg_temp.plan_of('Playa'), pg_temp.expense(number), description, amount, spent_on, category,
    method, pg_temp.paid(payers), pg_temp.split(split), notes)
$$;
create function pg_temp.edit(
  number integer, version integer, amount bigint, payers jsonb, split jsonb,
  method text default 'equal', description text default 'Tacos', spent_on date default current_date,
  category text default 'food', notes text default null
) returns void language sql as $$
  select public.update_expense(
    pg_temp.plan_of('Playa'), pg_temp.expense(number), version, description, amount, spent_on,
    category, method, pg_temp.paid(payers), pg_temp.split(split), notes)
$$;
-- What an expense leaves each person to pay, in order of arrival.
create function pg_temp.parts(number integer) returns bigint[] language sql security definer as $$
  select array_agg(part.amount_minor order by member.position)
  from public.expense_splits as part join public.plan_members as member on member.id = part.member_id
  where part.expense_id = pg_temp.expense(number)
$$;
create function pg_temp.balances() returns jsonb language sql security definer as $$
  select jsonb_object_agg(member.display_name, balance.balance_minor)
  from private.member_balances(pg_temp.plan_of('Playa')) as balance
  join public.plan_members as member on member.id = balance.member_id
$$;
create function pg_temp.last_log() returns table (who text, action text, changes jsonb)
language sql security definer as $$
  select member.display_name, log.action, log.changes
  from public.activity_log as log
  join public.plan_members as member on member.id = log.actor_member_id
  where log.plan_id = pg_temp.plan_of('Playa')
  order by log.id desc limit 1
$$;
create function pg_temp.log_size() returns bigint language sql security definer as $$
  select count(*) from public.activity_log where plan_id = pg_temp.plan_of('Playa')
$$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Playa', '🏖️', 'MXN');
select public.add_pending_member(pg_temp.plan_of('Playa'), 'Abuela');
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position) values
  (pg_temp.plan_of('Playa'), 'bbbbbbbb-0000-4000-8000-000000000002', 'Luis', 'member', 2),
  (pg_temp.plan_of('Playa'), 'cccccccc-0000-4000-8000-000000000003', 'Sofía', 'member', 3);
set local role authenticated;
select pg_temp.act_as('beto');
select public.create_plan('Depa', '🏠', 'MXN');

-- ── How an amount is split ──────────────────────────────────────────────────────────────────────
-- The same cases as src/lib/money/allocate.test.ts: the browser draws what the database saves.

reset role;
select results_eq(
  $$ select private.allocate(total, weights) from (values
       (1, 900::bigint, '{1,1,1}'::bigint[]),
       (2, 10000, '{1,1,1}'),
       (3, 100, '{1,2}'),
       (4, 1000, '{2,1,1}'),
       (5, 9999, '{3333,3333,3334}'),
       (6, 1, '{1,1,1}'),
       (7, 100000000000, '{3333,3333,3334}'),
       (8, 1001, '{1,2,3,4}'),
       (9, 77777, '{99,1,50}'),
       (10, 100000000000, '{60000000000,40000000000}')
     ) as item (place, total, weights) order by place $$,
  $$ values ('{300,300,300}'::bigint[]), ('{3334,3333,3333}'), ('{33,67}'), ('{500,250,250}'),
       ('{3333,3333,3333}'), ('{1,0,0}'), ('{33330000000,33330000000,33340000000}'),
       ('{100,200,300,401}'), ('{51333,518,25926}'),
       ('{60000000000,40000000000}') $$,
  'the parts follow the largest remainder, and ties go to whoever arrived first'
);
select is_empty(
  $$ select total, weights
     from generate_series(1, 2000, 37) as total,
       lateral (select array_agg((total * place * 7919) % 97 + 1) as weights
                from generate_series(1, total % 9 + 1) as place) as sample
     where (select sum(part) from unnest(private.allocate(total, weights)) as part) <> total $$,
  'the parts always add up to the amount'
);
set local role authenticated;

-- ── Creating ────────────────────────────────────────────────────────────────────────────────────

select pg_temp.act_as('luis');
select lives_ok(
  $$ select pg_temp.add(1, 10000, '{"Luis": 10000}', '{"Ana": 1, "Luis": 1, "Sofía": 1}') $$,
  'any member writes down an expense'
);
select is(pg_temp.parts(1), '{3334,3333,3333}'::bigint[], 'the extra centavo goes to whoever arrived first');
select is(
  pg_temp.balances(), '{"Ana": -3334, "Luis": 6667, "Sofía": -3333, "Abuela": 0}'::jsonb,
  'the balances come from the expenses'
);
select results_eq(
  'select * from pg_temp.last_log()',
  $$ values ('Luis', 'expense.created', '{"description": "Tacos", "amount_minor": 10000}'::jsonb) $$,
  'the history says who wrote it down'
);
select results_eq(
  $$ select has_movements, (select sum((member ->> 'balance_minor')::bigint)
       from jsonb_array_elements(members) as member)
     from public.my_plans(pg_temp.plan_of('Playa')) $$,
  $$ values (true, 0::numeric) $$,
  'the list of Plans knows there are expenses, and the balances add up to zero'
);

select lives_ok(
  $$ select pg_temp.add(1, 10000, '{"Luis": 10000}', '{"Ana": 1, "Luis": 1, "Sofía": 1}') $$,
  'sending the same expense again is not an error'
);
select is((select count(*) from public.expenses), 1::bigint, 'and it is still one expense');
select is(pg_temp.log_size(), 3::bigint, 'and it is in the history once, after the Plan and Abuela');

select lives_ok(
  $$ select pg_temp.add(2, 1000, '{"Ana": 700, "Abuela": 300}', '{"Ana": 2, "Luis": 1, "Abuela": 1}', 'shares') $$,
  'several people pay, somebody without an account too, and it is split by shares'
);
select is(pg_temp.parts(2), '{500,250,250}'::bigint[], 'each share weighs the same');
select lives_ok(
  $$ select pg_temp.add(3, 9999, '{"Ana": 9999}', '{"Ana": 3333, "Luis": 3333, "Sofía": 3334}', 'percent') $$,
  'it is split by percentages with two decimals'
);
select is(pg_temp.parts(3), '{3333,3333,3333}'::bigint[], 'and the parts still add up');
select lives_ok(
  $$ select pg_temp.add(4, 1000, '{"Ana": 1000}', '{"Luis": 999, "Sofía": 1}', 'exact') $$,
  'it is split by exact amounts, also among people who did not pay'
);
select results_eq(
  $$ select amount_minor, weight from public.expense_splits
     where expense_id = pg_temp.expense(4) order by amount_minor $$,
  $$ values (1::bigint, null::integer), (999, null) $$,
  'exact amounts have no weight'
);
select lives_ok(
  $$ select pg_temp.add(5, 1, '{"Ana": 1}', '{"Ana": 1, "Luis": 1}', notes => E'Primera línea\nSegunda 🎉') $$,
  'one centavo can be split, and a note has several lines'
);
select is(pg_temp.parts(5), '{1,0}'::bigint[], 'somebody gets nothing to pay');
select lives_ok(
  $$ select pg_temp.add(6, 100000000000, '{"Ana": 100000000000}', '{"Ana": 1}') $$, 'the largest amount fits'
);
select lives_ok(
  $$ select pg_temp.add(7, 100, '{"Ana": 100}', '{"Ana": 1}', spent_on => current_date + 1) $$,
  'it may already be tomorrow where they are'
);

-- ── What does not add up is not saved ───────────────────────────────────────────────────────────

select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 999}', '{"Ana": 1}') $$, 'payers_do_not_add_up', 'less paid than the amount'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 999, "Luis": 2}', '{"Ana": 1}') $$, 'payers_do_not_add_up', 'more paid than the amount'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{}', '{"Ana": 1}') $$, 'payers_do_not_add_up', 'nobody paid'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 1500, "Luis": -500}', '{"Ana": 1}') $$, '23514', null, 'nobody pays less than nothing'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 1000}', '{}') $$, 'split_does_not_add_up', 'it is for nobody'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 1000}', '{"Ana": 500, "Luis": 499}', 'exact') $$, 'split_does_not_add_up', 'something left to assign'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 1000}', '{"Ana": 1500, "Luis": -500}', 'exact') $$, 'split_does_not_add_up', 'a negative part'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 1000}', '{"Ana": 5000, "Luis": 4999}', 'percent') $$, 'split_does_not_add_up', '99.99 %'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 1000}', '{"Ana": 1, "Luis": 2}') $$, 'split_does_not_add_up', 'equal parts are equal'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 1000}', '{"Ana": 100}', 'shares') $$, 'split_does_not_add_up', 'too many shares'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '{"Ana": 1000}', '{"Ana": 1, "Luis": null}') $$, 'split_does_not_add_up', 'a part without a value'
);
select throws_ok(
  $$ select public.create_expense(
       pg_temp.plan_of('Playa'), pg_temp.expense(20), 'Tacos', 1000, current_date, 'food', 'equal',
       pg_temp.paid('{"Ana": 1000}') || pg_temp.paid('{"Ana": 1000}'), pg_temp.split('{"Ana": 1}')) $$,
  '23505', null, 'the same person does not pay twice'
);
select throws_ok(
  $$ select public.create_expense(
       pg_temp.plan_of('Playa'), pg_temp.expense(20), 'Tacos', 1000, current_date, 'food', 'equal',
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Beto', 'Depa'), 'amount_minor', 1000)),
       pg_temp.split('{"Ana": 1}')) $$,
  'member_not_found', 'nobody from another Plan pays'
);
select throws_ok(
  $$ select public.create_expense(
       pg_temp.plan_of('Playa'), pg_temp.expense(20), 'Tacos', 1000, current_date, 'food', 'equal',
       pg_temp.paid('{"Ana": 1000}'),
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Beto', 'Depa'), 'value', 1))) $$,
  'member_not_found', 'nor owes'
);

-- ── Odd values ──────────────────────────────────────────────────────────────────────────────────

select throws_ok($$ select pg_temp.add(20, 0, '{"Ana": 0}', '{"Ana": 1}') $$, '23514', null, 'nothing spent');
select throws_ok(
  $$ select pg_temp.add(20, 100000000001, '{"Ana": 100000000001}', '{"Ana": 1}') $$, '23514', null, 'an amount too large'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', description => ' ') $$, '23514', null, 'an empty description'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', description => repeat('a', 61)) $$, '23514', null, 'a long description'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', category => 'casino') $$, '23514', null, 'an unknown category'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', 'random') $$, '23514', null, 'an unknown way to split'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', notes => '') $$, '23514', null, 'an empty note'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', notes => repeat('a', 501)) $$, '23514', null, 'a long note'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', notes => E'hola\u202Eadios') $$, '23514', null, 'a note with invisible characters'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', spent_on => current_date + 2) $$, 'day_out_of_range', 'a day to come'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', spent_on => '1999-12-31') $$, 'day_out_of_range', 'a day too long ago'
);
select throws_ok(
  $$ select pg_temp.add(20, 100, '{"Ana": 100}', '{"Ana": 1}', spent_on => null) $$, 'day_out_of_range', 'no day'
);
select is((select count(*) from public.expenses), 7::bigint, 'none of those was saved');

-- ── Who reads and who writes ────────────────────────────────────────────────────────────────────

select pg_temp.act_as('beto');
select is_empty('select 1 from public.expenses', 'a stranger reads no expense');
select is_empty('select 1 from public.expense_payers', 'nor who paid');
select is_empty('select 1 from public.expense_splits', 'nor how it is split');
select throws_ok(
  $$ select pg_temp.add(21, 100, '{"Ana": 100}', '{"Ana": 1}') $$, 'plan_not_found', 'a stranger writes nothing down'
);
select throws_ok(
  $$ select pg_temp.edit(1, 1, 100, '{"Ana": 100}', '{"Ana": 1}') $$, 'plan_not_found', 'nor changes anything'
);
select throws_ok(
  $$ select public.delete_expense(pg_temp.plan_of('Playa'), pg_temp.expense(1)) $$, 'plan_not_found', 'nor deletes'
);
select throws_ok(
  $$ select public.restore_expense(pg_temp.plan_of('Playa'), pg_temp.expense(1)) $$, 'plan_not_found', 'nor restores'
);
select throws_ok(
  $$ select public.delete_expense(pg_temp.plan_of('Depa'), pg_temp.expense(1)) $$, 'expense_not_found', 'their own Plan is no way in'
);
select throws_ok(
  $$ select public.restore_expense(pg_temp.plan_of('Depa'), pg_temp.expense(1)) $$, 'expense_not_found', 'not even for its admin'
);
select throws_ok(
  $$ select public.create_expense(
       pg_temp.plan_of('Depa'), pg_temp.expense(1), 'Tacos', 100, current_date, 'food', 'equal',
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Beto', 'Depa'), 'amount_minor', 100)),
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Beto', 'Depa'), 'value', 1))) $$,
  '23505', null, 'the id of an expense from another Plan is taken'
);

select pg_temp.act_as('luis');
select is((select count(*) from public.expenses), 7::bigint, 'a member reads all the expenses of the Plan');
select throws_ok(
  $$ insert into public.expenses (id, plan_id, description, amount_minor, spent_on, category, split_method, created_by_member_id)
     values (pg_temp.expense(22), pg_temp.plan_of('Playa'), 'Tacos', 100, current_date, 'food', 'equal', pg_temp.member('Luis')) $$,
  '42501', null, 'nobody writes in the table of expenses'
);
select throws_ok('update public.expenses set amount_minor = 1', '42501', null, 'nor changes it');
select throws_ok('delete from public.expenses', '42501', null, 'nor empties it');
select throws_ok('update public.expense_payers set amount_minor = 1', '42501', null, 'nor who paid');
select throws_ok('update public.expense_splits set amount_minor = 1', '42501', null, 'nor the parts');

-- ── Editing ─────────────────────────────────────────────────────────────────────────────────────

reset role;
-- Ana wrote down the fourth one herself.
update public.expenses set created_by_member_id = pg_temp.member('Ana') where id = pg_temp.expense(4);
set local role authenticated;
select pg_temp.act_as('luis');
select throws_ok(
  $$ select pg_temp.edit(4, 1, 2000, '{"Ana": 2000}', '{"Sofía": 1}') $$, 'not_your_expense', 'a member does not change the expenses of others'
);
select throws_ok(
  $$ select public.delete_expense(pg_temp.plan_of('Playa'), pg_temp.expense(4)) $$, 'not_your_expense', 'nor deletes them'
);
select lives_ok(
  $$ select pg_temp.edit(1, 1, 12000, '{"Luis": 12000}', '{"Ana": 1, "Luis": 1, "Sofía": 1}') $$, 'whoever wrote it down changes it'
);
select results_eq(
  'select * from pg_temp.last_log()',
  $$ select 'Luis', 'expense.updated', jsonb_build_object(
       'title', 'Tacos',
       'amount_minor', '[10000, 12000]'::jsonb,
       'payers', jsonb_build_array(pg_temp.paid('{"Luis": 10000}'), pg_temp.paid('{"Luis": 12000}'))) $$,
  'the history says only what changed, before and after'
);
select is(pg_temp.parts(1), '{4000,4000,4000}'::bigint[], 'the parts follow the new amount');
select throws_ok(
  $$ select pg_temp.edit(1, 1, 500, '{"Luis": 500}', '{"Luis": 1}') $$, 'expense_changed', 'whoever had the old version overwrites nothing'
);
select lives_ok(
  $$ select pg_temp.edit(1, 2, 12000, '{"Luis": 12000}', '{"Ana": 1, "Luis": 1, "Sofía": 1}') $$, 'saving without changes is fine'
);
select is((select changes ->> 'title' from pg_temp.last_log()), 'Tacos', 'and adds nothing to the history');
select is(pg_temp.log_size(), 10::bigint, 'the Plan, Abuela, seven expenses and the only change');

select pg_temp.act_as('ana');
select lives_ok(
  $$ select pg_temp.edit(1, 3, 12000, '{"Luis": 6000, "Ana": 6000}', '{"Ana": 1, "Luis": 2}', 'shares',
       'Cena', current_date - 3, 'fun', 'Con propina') $$,
  'an admin changes any expense'
);
select results_eq(
  $$ select array_agg(key order by key) from pg_temp.last_log(), jsonb_object_keys(changes) as key $$,
  $$ values (array['category', 'description', 'notes', 'payers', 'spent_on', 'split', 'split_method', 'title']) $$,
  'the history has every change'
);
select is(
  (select changes -> 'notes' from pg_temp.last_log()), '[null, "Con propina"]'::jsonb, 'also when there was no note'
);
select throws_ok(
  $$ select pg_temp.edit(99, 1, 100, '{"Ana": 100}', '{"Ana": 1}') $$, 'expense_not_found', 'an expense that does not exist'
);
select throws_ok(
  $$ select pg_temp.edit(1, 4, 100, '{"Ana": 99}', '{"Ana": 1}') $$, 'payers_do_not_add_up', 'a change has to add up too'
);
select is(
  (select sum(value::bigint) from jsonb_each_text(pg_temp.balances())), 0::numeric, 'the balances still add up to zero'
);

-- ── The trash ───────────────────────────────────────────────────────────────────────────────────

select pg_temp.act_as('luis');
create temporary table before_trash on commit drop as select pg_temp.balances() as balances;
select lives_ok(
  $$ select public.delete_expense(pg_temp.plan_of('Playa'), pg_temp.expense(1)) $$, 'whoever wrote it down deletes it'
);
select isnt(pg_temp.balances(), (select balances from before_trash), 'it stops counting');
select results_eq(
  'select * from pg_temp.last_log()',
  $$ values ('Luis', 'expense.deleted', '{"description": "Cena", "amount_minor": 12000}'::jsonb) $$,
  'the history says who deleted it'
);
select results_eq(
  $$ select deleted_by_member_id = pg_temp.member('Luis'), deleted_at is not null
     from public.expenses where id = pg_temp.expense(1) $$,
  $$ values (true, true) $$, 'everybody sees it in the trash'
);
select throws_ok(
  $$ select public.delete_expense(pg_temp.plan_of('Playa'), pg_temp.expense(1)) $$, 'expense_not_found', 'it is not deleted twice'
);
select throws_ok(
  $$ select pg_temp.edit(1, 5, 100, '{"Luis": 100}', '{"Luis": 1}') $$, 'expense_not_found', 'nor changed there'
);
select throws_ok(
  $$ select public.restore_expense(pg_temp.plan_of('Playa'), pg_temp.expense(1)) $$, 'admin_only', 'a member does not restore it'
);
select pg_temp.act_as('ana');
select lives_ok(
  $$ select public.restore_expense(pg_temp.plan_of('Playa'), pg_temp.expense(1)) $$, 'an admin does'
);
select is(pg_temp.balances(), (select balances from before_trash), 'it comes back exactly as it was');
select is((select action from pg_temp.last_log()), 'expense.restored', 'and the history says so');
select throws_ok(
  $$ select public.restore_expense(pg_temp.plan_of('Playa'), pg_temp.expense(1)) $$, 'expense_not_found', 'only from the trash'
);

-- ── What expenses mean for the rest of the Plan ─────────────────────────────────────────────────

select throws_ok(
  $$ select public.delete_plan(pg_temp.plan_of('Playa')) $$, 'plan_has_movements', 'a Plan with expenses is not deleted'
);
select throws_ok(
  $$ select public.update_plan(pg_temp.plan_of('Playa'), 'Playa', '🏖️', 'USD') $$, 'currency_locked', 'nor changes its currency'
);
select throws_ok(
  $$ select public.remove_member(pg_temp.plan_of('Playa'), pg_temp.member('Sofía')) $$, 'balance_not_zero', 'nobody is removed with accounts to settle'
);
select pg_temp.act_as('sofia');
select throws_ok(
  $$ select public.leave_plan(pg_temp.plan_of('Playa')) $$, 'balance_not_zero', 'nor leaves'
);

-- Only Abuela owes Sofía: without that expense, both are even.
reset role;
delete from public.expenses;
set local role authenticated;
select pg_temp.act_as('sofia');
select pg_temp.add(30, 600, '{"Sofía": 600}', '{"Abuela": 1, "Sofía": 1}');
select public.delete_expense(pg_temp.plan_of('Playa'), pg_temp.expense(30));
select lives_ok($$ select public.leave_plan(pg_temp.plan_of('Playa')) $$, 'without accounts, she leaves');
select is_empty('select 1 from public.expenses', 'and reads no more expenses');
select pg_temp.act_as('ana');
select throws_ok(
  $$ select public.update_plan(pg_temp.plan_of('Playa'), 'Playa', '🏖️', 'USD') $$, 'currency_locked', 'what is in the trash keeps the currency'
);
select lives_ok(
  $$ select public.restore_expense(pg_temp.plan_of('Playa'), pg_temp.expense(30)) $$, 'it can be restored even if somebody left'
);
select is(
  pg_temp.balances(), '{"Ana": 0, "Luis": 0, "Sofía": 300, "Abuela": -300}'::jsonb, 'and she counts again'
);
select lives_ok(
  $$ select pg_temp.edit(30, 3, 800, '{"Sofía": 800}', '{"Abuela": 1, "Sofía": 1}') $$, 'whoever was in it stays in it'
);
select throws_ok(
  $$ select pg_temp.add(31, 600, '{"Sofía": 600}', '{"Ana": 1}') $$, 'member_not_found', 'but not in a new one'
);

select lives_ok($$ select public.archive_plan(pg_temp.plan_of('Playa')) $$, 'the Plan is archived');
select throws_ok(
  $$ select pg_temp.add(32, 100, '{"Ana": 100}', '{"Ana": 1}') $$, 'plan_archived', 'an archived Plan takes no expenses'
);
select throws_ok(
  $$ select pg_temp.edit(30, 4, 100, '{"Ana": 100}', '{"Ana": 1}') $$, 'plan_archived', 'nor changes'
);
select throws_ok(
  $$ select public.delete_expense(pg_temp.plan_of('Playa'), pg_temp.expense(30)) $$, 'plan_archived', 'nor deletions'
);
select is((select count(*) from public.expenses), 1::bigint, 'but it can still be read');
select lives_ok($$ select public.reopen_plan(pg_temp.plan_of('Playa')) $$, 'it is open again');
select public.delete_expense(pg_temp.plan_of('Playa'), pg_temp.expense(30));
select is(
  (select has_movements from public.my_plans(pg_temp.plan_of('Playa'))), false, 'the trash is not a movement'
);

-- ── The limit per day ───────────────────────────────────────────────────────────────────────────

reset role;
insert into public.expenses (id, plan_id, description, amount_minor, spent_on, category, split_method, created_by_member_id)
  select gen_random_uuid(), pg_temp.plan_of('Playa'), 'Café', 100, current_date, 'food', 'equal', pg_temp.member('Ana')
  from generate_series(1, 200);
set local role authenticated;
select throws_ok(
  $$ select pg_temp.add(40, 100, '{"Ana": 100}', '{"Ana": 1}') $$, 'too_many_expenses', 'no more than 200 in a day'
);
select pg_temp.act_as('luis');
select lives_ok($$ select pg_temp.add(40, 100, '{"Ana": 100}', '{"Ana": 1}') $$, 'the limit is for each person');

-- ── Deleting the Plan takes everything with it ──────────────────────────────────────────────────

reset role;
delete from public.expenses where id <> pg_temp.expense(30);
set local role authenticated;
select pg_temp.act_as('ana');
select lives_ok(
  $$ select public.delete_plan(pg_temp.plan_of('Playa')) $$, 'a Plan with nothing but trash is deleted'
);
select public.delete_plan_forever(pg_temp.plan_of('Playa'));
reset role;
select is_empty('select 1 from public.expense_splits', 'without leaving loose parts');

select * from finish();
rollback;
