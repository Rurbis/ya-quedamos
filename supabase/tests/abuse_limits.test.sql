-- What the security review found (SPEC-launch §4): things nobody does by accident and that one account
-- could repeat all day to bother others, or to fill what everybody shares.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;
delete from private.receipt_scans;
update private.scan_settings
  set is_on = true, monthly_per_person = 30, daily_total = 100, paused_until = null;

-- Ana creates the Plan and Luis is in it. Beto has the link.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com');
update public.profiles set display_name = case id
    when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
    when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
    when 'dddddddd-0000-4000-8000-000000000004' then 'Beto'
  end;

create function pg_temp.person(who text) returns uuid language sql immutable as $$
  select (case who
    when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
    when 'luis' then 'bbbbbbbb-0000-4000-8000-000000000002'
    when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
  end)::uuid
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', pg_temp.person(who))::text, true)
$$;
create function pg_temp.the_plan() returns uuid language sql security definer as $$
  select id from public.plans where name = 'Depa'
$$;
create function pg_temp.member(who text) returns uuid language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.the_plan() and display_name = who
$$;
create function pg_temp.request() returns uuid language sql security definer as $$
  select id from public.join_requests where user_id = pg_temp.person('beto') and status = 'pending'
$$;
create function pg_temp.recurring() returns public.recurring_expenses language sql security definer as $$
  select * from public.recurring_expenses where plan_id = pg_temp.the_plan()
$$;
create temp table links (token text not null);
grant all on links to authenticated;
-- Ana pays 300 that Luis and she share. `extra` is what nobody asked the browser to send.
create function pg_temp.payers(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 300) || extra)
$$;
create function pg_temp.halves(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('member_id', pg_temp.member('Ana'), 'value', 1) || extra,
    jsonb_build_object('member_id', pg_temp.member('Luis'), 'value', 1))
$$;
create function pg_temp.items(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object(
    'name', 'Renta', 'amount_minor', 300, 'member_ids', jsonb_build_array(pg_temp.member('Luis'))
  ) || extra)
$$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
insert into links select public.create_invite(pg_temp.the_plan(), 7);
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position)
  values (pg_temp.the_plan(), pg_temp.person('luis'), 'Luis', 'admin', 1);

-- ── Asking to come in, cancelling and asking again ──────────────────────────────────────────────
-- Each time, every admin gets a notice.
set local role authenticated;
select pg_temp.act_as('beto');
select is(public.request_to_join((select token from links)), true, 'Beto asks to come in');
select public.cancel_join_request(pg_temp.request());
select is(public.request_to_join((select token from links)), true, 'cancelled it by mistake: asks again');
select is(public.request_to_join((select token from links)), true, 'asking while waiting is the same request');
select public.cancel_join_request(pg_temp.request());
select is(public.request_to_join((select token from links)), true, 'and once more');
select public.cancel_join_request(pg_temp.request());
select throws_ok(
  $$ select public.request_to_join((select token from links)) $$, 'asked_too_often',
  'not after cancelling three times in a day'
);
reset role;
select is(
  (select count(*) from public.notifications where kind = 'join_request'), 6::bigint,
  'each admin heard three times at most'
);
update public.join_requests set created_at = created_at - interval '25 hours';
set local role authenticated;
select is(public.request_to_join((select token from links)), true, 'the next day they can ask');

-- ── Changing things all day long ────────────────────────────────────────────────────────────────
-- Each change is a line in the history, which is never deleted.
select pg_temp.act_as('ana');
select lives_ok(
  $$ select public.create_expense(pg_temp.the_plan(), 'eeeeeeee-0000-4000-8000-000000000001', 'Agua', 300,
       current_date, 'food', 'equal', pg_temp.payers(), pg_temp.halves()) $$, 'Ana adds an expense'
);
reset role;
insert into public.activity_log (plan_id, actor_member_id, action, entity_type, entity_id)
  select pg_temp.the_plan(), pg_temp.member('Ana'), 'expense.updated', 'expense', gen_random_uuid()
  from generate_series(1, 500 - (
    select count(*)::integer from public.activity_log where actor_member_id = pg_temp.member('Ana')
  ));
set local role authenticated;
select throws_ok(
  $$ select public.update_expense(pg_temp.the_plan(), 'eeeeeeee-0000-4000-8000-000000000001', 1, 'Agua fría',
       300, current_date, 'food', 'equal', pg_temp.payers(), pg_temp.halves()) $$, 'too_many_changes',
  'no more than 500 changes a day in a Plan'
);
select throws_ok(
  $$ select public.create_invite(pg_temp.the_plan(), 1) $$, 'too_many_changes', 'whatever the change is'
);
select pg_temp.act_as('luis');
select lives_ok(
  $$ select public.update_expense(pg_temp.the_plan(), 'eeeeeeee-0000-4000-8000-000000000001', 1, 'Agua fría',
       300, current_date, 'food', 'equal', pg_temp.payers(), pg_temp.halves()) $$, 'the others go on'
);
select lives_ok(
  $$ select public.delete_expense(pg_temp.the_plan(), 'eeeeeeee-0000-4000-8000-000000000001') $$,
  'and Luis leaves everybody even'
);
reset role;
insert into public.activity_log (plan_id, actor_member_id, action, entity_type, entity_id)
  select pg_temp.the_plan(), pg_temp.member('Luis'), 'expense.updated', 'expense', gen_random_uuid()
  from generate_series(1, 500);
set local role authenticated;
select lives_ok($$ select public.leave_plan(pg_temp.the_plan()) $$, 'nobody is kept in a Plan by the limit');
reset role;
select lives_ok(
  $$ delete from auth.users where id = pg_temp.person('ana') $$, 'nor without being able to delete their account'
);

-- ── What a recurring expense keeps ──────────────────────────────────────────────────────────────
-- It is kept as the browser sends it, and everybody in the Plan reads it.
insert into auth.users (id, email) values ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com');
update public.profiles set display_name = 'Ana' where id = pg_temp.person('ana');
delete from public.plans;
set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position)
  values (pg_temp.the_plan(), pg_temp.person('luis'), 'Luis', 'member', 1);
set local role authenticated;
select lives_ok(
  $$ select public.create_expense(pg_temp.the_plan(), 'eeeeeeee-0000-4000-8000-000000000002', 'Renta', 300,
       current_date, 'rent', 'equal', pg_temp.payers('{"junk": "anything"}'),
       pg_temp.halves('{"junk": "anything"}'), repeats => 'monthly') $$, 'an expense that repeats, with more than it needs'
);
select is((pg_temp.recurring()).payers, pg_temp.payers(), 'who paid is kept without the rest');
select is((pg_temp.recurring()).split, pg_temp.halves(), 'and so is the split');
select lives_ok(
  $$ select public.update_recurring_expense(pg_temp.the_plan(), (pg_temp.recurring()).id, 1, 'Renta', 300,
       'rent', 'items', pg_temp.payers(), pg_temp.halves('{"junk": "anything"}'), 'monthly',
       current_date + 3, items => pg_temp.items('{"junk": "anything"}')) $$, 'the same by item'
);
select is((pg_temp.recurring()).items, pg_temp.items(), 'the items are kept without the rest');
select is((pg_temp.recurring()).split, '[]'::jsonb, 'by item there is no other split to keep');
select lives_ok(
  $$ select public.update_recurring_expense(pg_temp.the_plan(), (pg_temp.recurring()).id, 2, 'Renta', 300,
       'rent', 'items', pg_temp.payers(), '[]', 'monthly', current_date + 3,
       items => pg_temp.items() || jsonb_build_object(
         'kind', 'discount', 'name', 'Descuento', 'amount_minor', 50, 'member_ids', '[]'::jsonb, 'junk', 1)) $$,
  'with a discount'
);
select is(
  (pg_temp.recurring()).items -> 1,
  '{"kind": "discount", "name": "Descuento", "amount_minor": 50, "member_ids": []}'::jsonb,
  'which is still a discount'
);
reset role;

-- ── Taking the tickets of everybody ─────────────────────────────────────────────────────────────
insert into private.receipt_scans (user_id, created_at)
  select pg_temp.person('luis'), now() - interval '2 hours' from generate_series(1, 20);
set local role authenticated;
select pg_temp.act_as('luis');
select is((select remaining from public.my_scans()), 30, 'scans that never end are given back');
select throws_ok(
  $$ select public.start_receipt_scan(pg_temp.the_plan()) $$, 'too_many_scans_today',
  'but one person does not start more than 20 in a day'
);
select pg_temp.act_as('ana');
select lives_ok($$ select public.start_receipt_scan(pg_temp.the_plan()) $$, 'there are left for the others');
reset role;
update private.receipt_scans set created_at = created_at - interval '1 day';
set local role authenticated;
select pg_temp.act_as('luis');
select lives_ok($$ select public.start_receipt_scan(pg_temp.the_plan()) $$, 'and for them the next day');

select * from finish();
rollback;
