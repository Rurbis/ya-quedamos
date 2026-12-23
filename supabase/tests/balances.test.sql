begin;
create extension if not exists pgtap with schema extensions;
select plan(80);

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
-- Payments by number: pg_temp.payment(7) is always the same one.
create function pg_temp.payment(number integer) returns uuid language sql immutable as $$
  select ('ffffffff-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid
$$;
create function pg_temp.pay(number integer, payer text, receiver text, amount bigint) returns text
language sql as $$
  select public.record_settlement(
    pg_temp.plan_of('Playa'), pg_temp.payment(number), pg_temp.member(payer),
    pg_temp.member(receiver), amount)
$$;
create function pg_temp.answer(number integer, arrived boolean) returns void language sql as $$
  select public.answer_settlement(pg_temp.plan_of('Playa'), pg_temp.payment(number), arrived)
$$;
create function pg_temp.cancel(number integer) returns void language sql as $$
  select public.cancel_settlement(pg_temp.plan_of('Playa'), pg_temp.payment(number))
$$;
create function pg_temp.status_of(number integer) returns text language sql security definer as $$
  select status from public.settlements where id = pg_temp.payment(number)
$$;
-- An expense in equal parts: pg_temp.spend(900, '{"Ana": 900}', '{Ana,Luis}').
create function pg_temp.spend(amount bigint, payers jsonb, among text[]) returns void
language sql as $$
  select public.create_expense(
    pg_temp.plan_of('Playa'), gen_random_uuid(), 'Tacos', amount, current_date, 'food', 'equal',
    (select jsonb_agg(jsonb_build_object('member_id', pg_temp.member(key), 'amount_minor', value))
      from jsonb_each(payers)),
    (select jsonb_agg(jsonb_build_object('member_id', pg_temp.member(who), 'value', 1))
      from unnest(among) as who))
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
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Playa', '🏖️', 'MXN');
select public.add_pending_member(pg_temp.plan_of('Playa'), 'Abuela');
select public.add_pending_member(pg_temp.plan_of('Playa'), 'Tío');
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position) values
  (pg_temp.plan_of('Playa'), 'bbbbbbbb-0000-4000-8000-000000000002', 'Luis', 'member', 3),
  (pg_temp.plan_of('Playa'), 'cccccccc-0000-4000-8000-000000000003', 'Sofía', 'member', 4);
set local role authenticated;
select pg_temp.act_as('beto');
select public.create_plan('Depa', '🏠', 'MXN');

-- Ana pays 900 for herself, Luis and Sofía; Sofía pays 400 for herself and Abuela.
select pg_temp.act_as('ana');
select pg_temp.spend(900, '{"Ana": 900}', '{Ana,Luis,Sofía}');
select pg_temp.spend(400, '{"Sofía": 400}', '{Sofía,Abuela}');
select is(
  pg_temp.balances(), '{"Ana": 600, "Luis": -300, "Sofía": -100, "Abuela": -200, "Tío": 0}'::jsonb, 'where everybody starts'
);

-- ── Whoever owes writes it down, whoever receives confirms it ───────────────────────────────────

select pg_temp.act_as('luis');
select is(pg_temp.pay(1, 'Luis', 'Ana', 300), 'pending', 'a payment somebody says they made waits');
select is(
  pg_temp.balances(), '{"Ana": 600, "Luis": -300, "Sofía": -100, "Abuela": -200, "Tío": 0}'::jsonb, 'and changes no balance'
);
select results_eq(
  'select * from pg_temp.last_log()',
  $$ values ('Luis', 'settlement.created', jsonb_build_object(
    'from', pg_temp.member('Luis'), 'to', pg_temp.member('Ana'), 'amount_minor', 300)) $$,
  'it is in the history'
);
select is(pg_temp.pay(1, 'Luis', 'Ana', 300), 'pending', 'sending it twice is fine');
select is((select count(*) from public.settlements), 1::bigint, 'and creates it once');
select is(
  (select jsonb_path_query_array(pending_settlements, '$[*].amount_minor') from public.my_plans(pg_temp.plan_of('Playa'))),
  '[300]'::jsonb, 'it comes along with the Plan'
);

select throws_ok($$ select pg_temp.answer(1, true) $$, 'not_your_settlement', 'who paid cannot confirm it');
select pg_temp.act_as('sofia');
select throws_ok($$ select pg_temp.answer(1, true) $$, 'not_your_settlement', 'nor can a third person');
select throws_ok($$ select pg_temp.cancel(1) $$, 'not_your_settlement', 'nor take it back');
select pg_temp.act_as('ana');
select lives_ok($$ select pg_temp.answer(1, true) $$, 'who received it confirms it');
select is(
  pg_temp.balances(), '{"Ana": 300, "Luis": 0, "Sofía": -100, "Abuela": -200, "Tío": 0}'::jsonb, 'now it counts for both'
);
select results_eq(
  'select who, action from pg_temp.last_log()', $$ values ('Ana', 'settlement.confirmed') $$, 'and the history says who confirmed it'
);
select is(
  (select pending_settlements from public.my_plans(pg_temp.plan_of('Playa'))), '[]'::jsonb, 'nothing waits anymore'
);
select throws_ok($$ select pg_temp.answer(1, false) $$, 'settlement_already_answered', 'it is answered only once');
select results_eq(
  $$ select decided_by_member_id, decided_at is not null from public.settlements where id = pg_temp.payment(1) $$,
  $$ values (pg_temp.member('Ana'), true) $$, 'it keeps who answered and when'
);

-- ── Whoever receives writes it down: there is nobody else to ask ────────────────────────────────

select pg_temp.act_as('ana');
select is(pg_temp.pay(2, 'Sofía', 'Ana', 50), 'confirmed', 'whoever received it confirms it by writing it down');
select is(
  pg_temp.balances(), '{"Ana": 250, "Luis": 0, "Sofía": -50, "Abuela": -200, "Tío": 0}'::jsonb, 'it counts at once'
);

-- ── Rejecting and taking back ───────────────────────────────────────────────────────────────────

select pg_temp.act_as('sofia');
select is(pg_temp.pay(3, 'Sofía', 'Ana', 50), 'pending', 'another payment waits');
select pg_temp.act_as('ana');
select lives_ok($$ select pg_temp.answer(3, false) $$, 'it did not arrive');
select is(
  pg_temp.balances(), '{"Ana": 250, "Luis": 0, "Sofía": -50, "Abuela": -200, "Tío": 0}'::jsonb, 'a rejected payment changes nothing'
);
select is(pg_temp.status_of(3), 'rejected', 'but it stays in the list');
select results_eq(
  'select who, action from pg_temp.last_log()', $$ values ('Ana', 'settlement.rejected') $$, 'and in the history'
);
select throws_ok($$ select pg_temp.cancel(3) $$, 'settlement_already_answered', 'there is nothing left to cancel');

select pg_temp.act_as('sofia');
select pg_temp.pay(4, 'Sofía', 'Ana', 60);
select lives_ok($$ select pg_temp.cancel(4) $$, 'whoever wrote it down takes it back while it waits');
select is(pg_temp.status_of(4), 'cancelled', 'it is cancelled');
select results_eq(
  'select who, action from pg_temp.last_log()', $$ values ('Sofía', 'settlement.cancelled') $$, 'and the history says so'
);
select throws_ok($$ select pg_temp.cancel(2) $$, 'not_your_settlement', 'who paid cannot cancel one that counts');
select pg_temp.act_as('ana');
select throws_ok($$ select pg_temp.answer(4, true) $$, 'settlement_already_answered', 'a cancelled one cannot be confirmed');
select lives_ok($$ select pg_temp.cancel(2) $$, 'who received it cancels one that counts');
select is(
  pg_temp.balances(), '{"Ana": 300, "Luis": 0, "Sofía": -100, "Abuela": -200, "Tío": 0}'::jsonb, 'the balances go back to what they were'
);

-- ── People without an account ───────────────────────────────────────────────────────────────────

select is(pg_temp.pay(5, 'Abuela', 'Ana', 50), 'confirmed', 'Ana received it from somebody without an account');
select pg_temp.act_as('luis');
select is(pg_temp.pay(6, 'Luis', 'Abuela', 20), 'pending', 'who has no account cannot confirm');
select throws_ok($$ select pg_temp.answer(6, true) $$, 'not_your_settlement', 'and who paid does not do it for them');
select is(pg_temp.pay(7, 'Abuela', 'Luis', 20), 'confirmed', 'a member writes down what somebody without an account paid them');
select throws_ok(
  $$ select pg_temp.pay(8, 'Abuela', 'Tío', 20) $$, 'not_your_settlement', 'but not a payment between others'
);
select throws_ok(
  $$ select pg_temp.pay(8, 'Sofía', 'Ana', 20) $$, 'not_your_settlement', 'whoever they are'
);
select pg_temp.act_as('ana');
select lives_ok($$ select pg_temp.answer(6, true) $$, 'an admin answers for who has no account');
select is(pg_temp.pay(8, 'Abuela', 'Tío', 20), 'confirmed', 'an admin writes down a payment between two of them');
select is(pg_temp.pay(9, 'Abuela', 'Sofía', 20), 'pending', 'who has an account answers for themselves');
select throws_ok($$ select pg_temp.answer(9, true) $$, 'not_your_settlement', 'even when an admin wrote it down');
select lives_ok($$ select pg_temp.cancel(9) $$, 'the admin can take it back');
select is(
  (select sum(value::bigint) from jsonb_each_text(pg_temp.balances())), 0::numeric, 'the balances add up to zero'
);

-- ── What is not a payment ───────────────────────────────────────────────────────────────────────

select throws_ok($$ select pg_temp.pay(10, 'Ana', 'Ana', 20) $$, 'member_not_found', 'nobody pays themselves');
select throws_ok(
  $$ select public.record_settlement(pg_temp.plan_of('Playa'), pg_temp.payment(10), pg_temp.member('Ana'), pg_temp.member('Beto', 'Depa'), 20) $$,
  'member_not_found', 'nor somebody from another Plan'
);
select throws_ok(
  $$ select public.record_settlement(pg_temp.plan_of('Playa'), pg_temp.payment(10), pg_temp.member('Ana'), null, 20) $$,
  'member_not_found', 'nor nobody'
);
select throws_ok($$ select pg_temp.pay(10, 'Ana', 'Luis', 0) $$, '23514', null, 'nothing is not an amount');
select throws_ok($$ select pg_temp.pay(10, 'Ana', 'Luis', -5) $$, '23514', null, 'nor less than nothing');
select throws_ok(
  $$ select pg_temp.pay(10, 'Ana', 'Luis', 100000000001) $$, '23514', null, 'nor more than the maximum'
);
select throws_ok($$ select pg_temp.answer(99, true) $$, 'settlement_not_found', 'one that does not exist cannot be answered');
select throws_ok($$ select pg_temp.cancel(99) $$, 'settlement_not_found', 'nor cancelled');

-- ── Where a balance comes from ──────────────────────────────────────────────────────────────────

select pg_temp.spend(700, '{"Ana": 500, "Luis": 200}', '{Ana,Luis,Abuela}');
select results_eq(
  $$ select kind, paid_minor, part_minor, other_member_id, net_minor
     from public.member_account(pg_temp.plan_of('Playa'), pg_temp.member('Luis'), 100)
     order by kind, net_minor $$,
  $$ values
    ('expense', 0::bigint, 300::bigint, null::uuid, -300::bigint),
    ('expense', 200, 233, null, -33),
    ('settlement', null, null, pg_temp.member('Abuela'), -20),
    ('settlement', null, null, pg_temp.member('Abuela'), 20),
    ('settlement', null, null, pg_temp.member('Ana'), 300) $$,
  'each expense and each confirmed payment of a person'
);
select is(
  (
    select jsonb_object_agg(who, coalesce((
      select sum(net_minor) from public.member_account(pg_temp.plan_of('Playa'), pg_temp.member(who), 100)
    ), 0))
    from unnest('{Ana,Luis,Sofía,Abuela,Tío}'::text[]) as who
  ),
  pg_temp.balances(), 'the detail of everybody adds up to their balance'
);
select is(
  (select count(*) from public.member_account(pg_temp.plan_of('Playa'), pg_temp.member('Luis'), 2)),
  2::bigint, 'it can be asked for in parts'
);
select pg_temp.act_as('beto');
select is_empty(
  $$ select * from public.member_account(pg_temp.plan_of('Playa'), pg_temp.member('Luis'), 100) $$, 'a stranger gets nothing'
);

-- ── Strangers and direct writes ─────────────────────────────────────────────────────────────────

select is_empty('select * from public.settlements', 'a stranger reads no payment');
select throws_ok($$ select pg_temp.pay(20, 'Luis', 'Ana', 5) $$, 'plan_not_found', 'nor writes one down');
select throws_ok($$ select pg_temp.answer(1, true) $$, 'plan_not_found', 'nor answers');
select throws_ok($$ select pg_temp.cancel(1) $$, 'plan_not_found', 'nor cancels');
select pg_temp.act_as('luis');
select isnt_empty('select * from public.settlements', 'a member reads them all');
select throws_ok(
  $$ insert into public.settlements (id, plan_id, from_member_id, to_member_id, amount_minor, status, created_by_member_id, decided_by_member_id, decided_at)
     values (pg_temp.payment(21), pg_temp.plan_of('Playa'), pg_temp.member('Luis'), pg_temp.member('Ana'), 5, 'confirmed', pg_temp.member('Luis'), pg_temp.member('Ana'), now()) $$,
  '42501', null, 'nobody writes in the table'
);
select throws_ok(
  $$ update public.settlements set status = 'confirmed' $$, '42501', null, 'nor changes it'
);
select throws_ok($$ delete from public.settlements $$, '42501', null, 'nor deletes from it');
reset role;
select is(
  has_function_privilege('authenticated', 'private.answers_for(public.plan_members, uuid)', 'execute'),
  false, 'the inner functions are closed'
);
set local role anon;
select throws_ok('select * from public.settlements', '42501', null, 'without an account there is nothing to read');
select throws_ok(
  $$ select public.record_settlement(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 5) $$,
  '42501', null, 'nor to call'
);
reset role;

-- ── Someone who is no longer there ──────────────────────────────────────────────────────────────

delete from public.settlements;
delete from public.expenses;
set local role authenticated;
select pg_temp.act_as('ana');
select is(
  pg_temp.balances(), '{"Ana": 0, "Luis": 0, "Sofía": 0, "Abuela": 0, "Tío": 0}'::jsonb, 'starting over'
);
select pg_temp.spend(400, '{"Sofía": 400}', '{Ana,Sofía}');
select pg_temp.act_as('luis');
select lives_ok($$ select public.leave_plan(pg_temp.plan_of('Playa')) $$, 'Luis leaves with nothing to settle');
select pg_temp.act_as('ana');
select throws_ok(
  $$ select pg_temp.pay(30, 'Ana', 'Luis', 10) $$, 'member_not_found', 'and there is nothing to pay him'
);
reset role;
update public.plan_members set status = 'deleted', user_id = null where id = pg_temp.member('Sofía');
set local role authenticated;
select is(pg_temp.pay(31, 'Ana', 'Sofía', 200), 'confirmed', 'an admin settles with who deleted their account');
select is(
  pg_temp.balances(), '{"Ana": 0, "Luis": 0, "Sofía": 0, "Abuela": 0, "Tío": 0}'::jsonb, 'and everybody is even'
);

-- ── What a payment means for the Plan ───────────────────────────────────────────────────────────

reset role;
delete from public.expenses;
delete from public.settlements;
set local role authenticated;
select pg_temp.pay(40, 'Ana', 'Abuela', 500);
select throws_ok(
  $$ select public.delete_plan(pg_temp.plan_of('Playa')) $$, 'plan_has_movements', 'a payment that counts is something to lose'
);
select throws_ok(
  $$ select public.remove_member(pg_temp.plan_of('Playa'), pg_temp.member('Abuela')) $$, 'balance_not_zero', 'money lent is a debt too'
);
select pg_temp.cancel(40);
select is(
  (select has_movements from public.my_plans(pg_temp.plan_of('Playa'))), false, 'a cancelled one is not'
);
select throws_ok(
  $$ select public.update_plan(pg_temp.plan_of('Playa'), 'Playa', '🏖️', 'USD') $$, 'currency_locked', 'but the history keeps its currency'
);

select public.archive_plan(pg_temp.plan_of('Playa'));
select throws_ok($$ select pg_temp.pay(41, 'Ana', 'Abuela', 5) $$, 'plan_archived', 'an archived Plan takes no payments');
select is((select count(*) from public.settlements), 1::bigint, 'but they can still be read');
select public.reopen_plan(pg_temp.plan_of('Playa'));

reset role;
insert into public.settlements (id, plan_id, from_member_id, to_member_id, amount_minor, status, created_by_member_id)
  select gen_random_uuid(), pg_temp.plan_of('Playa'), pg_temp.member('Ana'), pg_temp.member('Abuela'), 5, 'pending', pg_temp.member('Ana')
  from generate_series(1, 99);
set local role authenticated;
select throws_ok($$ select pg_temp.pay(42, 'Ana', 'Abuela', 5) $$, 'too_many_settlements', 'no more than 100 in a day');

reset role;
update public.settlements set status = 'rejected', decided_by_member_id = pg_temp.member('Ana'), decided_at = now()
  where status = 'pending';
set local role authenticated;
select lives_ok(
  $$ select public.delete_plan(pg_temp.plan_of('Playa')) $$, 'a Plan with no payment that counts is deleted'
);
select public.delete_plan_forever(pg_temp.plan_of('Playa'));
reset role;
select is_empty('select 1 from public.settlements', 'and takes them along');

select * from finish();
rollback;
