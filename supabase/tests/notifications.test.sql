begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;
delete from public.push_subscriptions;
delete from public.notification_settings;

-- Ana creates the Plan, Luis and Sofía are in it, Pepe has no account. Beto is a stranger.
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

-- Today, as the app sees it.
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
create function pg_temp.member(who text) returns uuid language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.plan_of('Depa') and display_name = who
$$;
create function pg_temp.id(number integer) returns uuid language sql immutable as $$
  select ('eeeeeeee-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid
$$;
-- `payer` pays it all and it is split in equal parts between Ana, Luis, Sofía and Pepe.
create function pg_temp.add(number integer, description text, amount bigint, payer text default 'Ana')
returns void language sql as $$
  select public.create_expense(
    pg_temp.plan_of('Depa'), pg_temp.id(number), description, amount, pg_temp.today(), 'food', 'equal',
    jsonb_build_array(jsonb_build_object('member_id', pg_temp.member(payer), 'amount_minor', amount)),
    (select jsonb_agg(jsonb_build_object('member_id', pg_temp.member(name), 'value', 1))
     from unnest(array['Ana', 'Luis', 'Sofía', 'Pepe']) as name))
$$;
create function pg_temp.pay(number integer, payer text, receiver text, amount bigint) returns text
language sql as $$
  select public.record_settlement(
    pg_temp.plan_of('Depa'), pg_temp.id(number), pg_temp.member(payer), pg_temp.member(receiver), amount)
$$;
-- What each person got, oldest first: kind and what it says.
create function pg_temp.notices(who text) returns text[] language sql security definer as $$
  select coalesce(array_agg(
    kind || ':' || coalesce(facts ->> 'description', facts ->> 'from', facts ->> 'actor', '')
    order by id
  ), '{}')
  from public.notifications where user_id = pg_temp.person(who)
$$;
create function pg_temp.latest(who text) returns public.notifications language sql security definer as $$
  select * from public.notifications where user_id = pg_temp.person(who) order by id desc limit 1
$$;
create function pg_temp.forget_notices() returns void language sql security definer as $$
  delete from public.notifications
$$;
create function pg_temp.device(number integer) returns text language sql immutable as $$
  select 'https://fcm.googleapis.com/fcm/send/device-' || number
$$;
create function pg_temp.subscribe(number integer) returns void language sql as $$
  select public.save_push_subscription(
    pg_temp.device(number), 'B' || repeat('A', 86), repeat('Q', 22))
$$;
grant execute on all functions in schema pg_temp to authenticated, service_role;

set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position) values
  (pg_temp.plan_of('Depa'), pg_temp.person('luis'), 'Luis', 'member', 1),
  (pg_temp.plan_of('Depa'), pg_temp.person('sofia'), 'Sofía', 'member', 2),
  (pg_temp.plan_of('Depa'), null, 'Pepe', 'member', 3);
set local role authenticated;
select pg_temp.act_as('beto');
select public.create_plan('Otro', '🏢', 'MXN');

-- ── A new expense ───────────────────────────────────────────────────────────────────────────────

select pg_temp.act_as('ana');
select pg_temp.add(1, 'Tacos', 48000);
select is(pg_temp.notices('luis'), array['expense_added:Tacos'], 'the others hear of a new expense');
select is(pg_temp.notices('sofia'), array['expense_added:Tacos'], 'every one of them');
select is(pg_temp.notices('ana'), '{}'::text[], 'whoever added it does not');
select is(pg_temp.notices('beto'), '{}'::text[], 'nobody outside the Plan does');
select is(
  (pg_temp.latest('luis')).facts,
  jsonb_build_object(
    'plan', 'Depa', 'emoji', '🏠', 'currency', 'MXN', 'actor', 'Ana', 'description', 'Tacos',
    'amount_minor', 48000
  ),
  'it says who, what, how much and where'
);
select is((pg_temp.latest('luis')).in_bell, true, 'it goes to the bell');
select is((pg_temp.latest('luis')).push_state, 'none', 'and not to a device nobody turned on');
select is(
  (pg_temp.latest('luis')).entity_id, pg_temp.id(1), 'it points at the expense, to open it'
);

reset role;
update public.plan_members set display_name = 'Anita' where id = pg_temp.member('Ana');
select is((pg_temp.latest('luis')).facts ->> 'actor', 'Ana', 'it reads as it was, after a rename');
update public.plan_members set display_name = 'Ana' where display_name = 'Anita';

-- ── What each person reads ──────────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('luis');
select is(
  (select count(*) from public.notifications)::integer, 1, 'Luis reads his own notifications only'
);
select throws_ok(
  $$ insert into public.notifications (user_id, plan_id, kind, entity_id, in_bell, push_state)
     values (auth.uid(), pg_temp.plan_of('Depa'), 'expense_added', gen_random_uuid(), true, 'none') $$,
  '42501', null, 'nobody writes a notification by hand'
);
select throws_ok(
  $$ update public.notifications set read_at = now() $$, '42501', null, 'nor changes one'
);
select throws_ok(
  $$ select * from public.push_subscriptions $$, '42501', null, 'the keys of the devices stay closed'
);
select public.mark_notifications_read();
select is(
  (select count(*) from public.notifications where read_at is null)::integer, 0,
  'opening Avisos marks his as read'
);
reset role;
select is((pg_temp.latest('sofia')).read_at, null, 'and nobody else''s');

-- ── Recurring expenses ──────────────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('sofia');
select public.create_expense(
  pg_temp.plan_of('Depa'), pg_temp.id(2), 'Internet', 60000, pg_temp.today(), 'rent', 'equal',
  jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Sofía'), 'amount_minor', 60000)),
  jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Sofía'), 'value', 1)),
  repeats => 'weekly'
);
reset role;
update public.recurring_expenses set next_on = pg_temp.today() where description = 'Internet';
select pg_temp.forget_notices();
set local role service_role;
select public.run_daily_tasks();
reset role;
select is(
  pg_temp.notices('sofia'), array['recurring_added:Internet'],
  'one that writes itself down reaches whoever created it too: nobody did it by hand'
);
select is(pg_temp.notices('ana'), array['recurring_added:Internet'], 'and everybody else');

-- ── Payments ────────────────────────────────────────────────────────────────────────────────────

select pg_temp.forget_notices();
set local role authenticated;
select pg_temp.act_as('luis');
select is(pg_temp.pay(10, 'Luis', 'Ana', 12000), 'pending', 'Luis says he paid Ana');
select is(pg_temp.notices('ana'), array['payment_to_confirm:Luis'], 'Ana has to confirm it');
select is(pg_temp.notices('sofia'), '{}'::text[], 'it is nothing to the others');
select is((pg_temp.latest('ana')).facts ->> 'amount_minor', '12000', 'with the amount');
select is((pg_temp.latest('ana')).facts ->> 'yours', 'true', 'the money was for her');
select pg_temp.act_as('ana');
select public.answer_settlement(pg_temp.plan_of('Depa'), pg_temp.id(10), true);
select is(pg_temp.notices('luis'), array['payment_confirmed:Luis'], 'Luis hears that it arrived');
select is(pg_temp.notices('ana'), array['payment_to_confirm:Luis'], 'Ana, who answered, does not');

select pg_temp.forget_notices();
select is(pg_temp.pay(11, 'Sofía', 'Ana', 5000), 'confirmed', 'Ana writes down what Sofía gave her');
select is(pg_temp.notices('sofia'), array['payment_confirmed:Sofía'], 'Sofía hears of it');

select pg_temp.forget_notices();
select pg_temp.act_as('sofia');
select pg_temp.pay(12, 'Sofía', 'Luis', 3000);
select pg_temp.act_as('luis');
select public.answer_settlement(pg_temp.plan_of('Depa'), pg_temp.id(12), false);
select is(pg_temp.notices('sofia'), array['payment_rejected:Sofía'], 'and if it did not arrive');

select pg_temp.forget_notices();
select pg_temp.pay(13, 'Luis', 'Pepe', 2000);
select is(
  pg_temp.notices('ana'), array['payment_to_confirm:Luis'],
  'a payment to somebody without an account goes to the admins, who answer for them'
);
select is((pg_temp.latest('ana')).facts ->> 'yours', 'false', 'and it says the money was not for them');

-- ── Who wants to come in ────────────────────────────────────────────────────────────────────────

select pg_temp.forget_notices();
select pg_temp.act_as('ana');
select set_config('test.token', public.create_invite(pg_temp.plan_of('Depa'), 7), true);
select pg_temp.act_as('beto');
select public.request_to_join(current_setting('test.token'));
select is(pg_temp.notices('ana'), array['join_request:Beto'], 'the admins hear who wants to come in');
select is(pg_temp.notices('luis'), '{}'::text[], 'the others do not');

-- ── What each person wants ──────────────────────────────────────────────────────────────────────

select pg_temp.forget_notices();
select pg_temp.act_as('sofia');
select public.save_notification_settings(
  expenses_bell => false, expenses_push => false, payments_bell => true, payments_push => true,
  reminders_bell => true, reminders_push => true, requests_bell => true, requests_push => true
);
select pg_temp.act_as('luis');
select pg_temp.subscribe(1);
select public.save_notification_settings(
  expenses_bell => false, expenses_push => true, payments_bell => true, payments_push => false,
  reminders_bell => true, reminders_push => true, requests_bell => true, requests_push => true
);
select pg_temp.act_as('ana');
select pg_temp.add(3, 'Pizza', 32000);
select is(pg_temp.notices('sofia'), '{}'::text[], 'Sofía turned new expenses off');
select is(pg_temp.notices('luis'), array['expense_added:Pizza'], 'Luis wants them on his phone only');
select is((pg_temp.latest('luis')).in_bell, false, 'so not in the bell');
select is((pg_temp.latest('luis')).push_state, 'pending', 'but waiting for the push');
select pg_temp.act_as('luis');
select is(
  (select count(*) from public.notifications where kind = 'expense_added')::integer, 0,
  'what is only for the phone does not show in Avisos'
);
select pg_temp.pay(14, 'Luis', 'Ana', 1000);
select pg_temp.act_as('ana');
select public.answer_settlement(pg_temp.plan_of('Depa'), pg_temp.id(14), true);
select is((pg_temp.latest('luis')).push_state, 'none', 'payments he wants in the bell only');
select pg_temp.act_as('sofia');
select is(
  (select expenses_bell from public.notification_settings)::text, 'false', 'each one reads their own'
);
select pg_temp.act_as('beto');
select is(
  (select count(*) from public.notification_settings)::integer, 0, 'and nobody else''s'
);

-- ── Reminders ───────────────────────────────────────────────────────────────────────────────────

select pg_temp.forget_notices();
select pg_temp.act_as('ana');
select isnt(
  public.remind_debt(pg_temp.plan_of('Depa'), pg_temp.member('Sofía')), null,
  'Ana, who is owed, reminds Sofía'
);
select is(pg_temp.notices('sofia'), array['debt_reminder:Ana'], 'Sofía gets it');
reset role;
select is(
  ((pg_temp.latest('sofia')).facts ->> 'amount_minor')::bigint,
  (select -balance_minor from private.member_balances(pg_temp.plan_of('Depa'))
   where member_id = pg_temp.member('Sofía')),
  'with all she owes'
);
set local role authenticated;
select throws_ok(
  $$ select public.remind_debt(pg_temp.plan_of('Depa'), pg_temp.member('Sofía')) $$,
  'P0001', 'reminded_recently', 'once every 24 hours'
);
select throws_ok(
  $$ select public.remind_debt(pg_temp.plan_of('Depa'), pg_temp.member('Pepe')) $$,
  'P0001', 'reminder_needs_account', 'Pepe has no account: WhatsApp is the way'
);
select throws_ok(
  $$ select public.remind_debt(pg_temp.plan_of('Depa'), pg_temp.member('Ana')) $$,
  'P0001', 'nothing_to_remind', 'nobody reminds themselves'
);
select pg_temp.act_as('sofia');
select throws_ok(
  $$ select public.remind_debt(pg_temp.plan_of('Depa'), pg_temp.member('Ana')) $$,
  'P0001', 'nothing_to_remind', 'who owes does not remind who is owed'
);
select pg_temp.act_as('beto');
select throws_ok(
  $$ select public.remind_debt(pg_temp.plan_of('Depa'), pg_temp.member('Sofía')) $$,
  'P0001', 'plan_not_found', 'nor does a stranger'
);
select pg_temp.act_as('sofia');
select is(
  (select count(*) from public.debt_reminders)::integer, 1, 'the members see when the last one went out'
);
reset role;
update public.debt_reminders set created_at = now() - interval '25 hours';
set local role authenticated;
select pg_temp.act_as('ana');
select lives_ok(
  $$ select public.remind_debt(pg_temp.plan_of('Depa'), pg_temp.member('Sofía')) $$,
  'the next day, again'
);

-- ── Devices ─────────────────────────────────────────────────────────────────────────────────────

select throws_ok(
  $$ select public.save_push_subscription('https://evil.example.com', 'B' || repeat('A', 86), repeat('Q', 22)) $$,
  '23514', null, 'a device is a push address'
);
select throws_ok(
  $$ select public.save_push_subscription(pg_temp.device(50), 'nope', repeat('Q', 22)) $$,
  '23514', null, 'with real keys'
);
select pg_temp.subscribe(number) from generate_series(2, 12) as number;
reset role;
select is(
  (select count(*) from public.push_subscriptions where user_id = pg_temp.person('ana'))::integer, 10,
  'ten devices at most'
);
select is(
  (select count(*) from public.push_subscriptions where endpoint = pg_temp.device(2))::integer, 0,
  'the oldest one goes'
);
set local role authenticated;
select pg_temp.act_as('sofia');
select pg_temp.subscribe(12);
reset role;
select is(
  (select user_id from public.push_subscriptions where endpoint = pg_temp.device(12)),
  pg_temp.person('sofia'), 'the same phone with another account changes owner'
);
set local role authenticated;
select pg_temp.act_as('ana');
select public.forget_push_subscription(pg_temp.device(12));
reset role;
select is(
  (select count(*) from public.push_subscriptions where endpoint = pg_temp.device(12))::integer, 1,
  'nobody turns off somebody else''s device'
);
set local role authenticated;
select pg_temp.act_as('sofia');
select public.forget_push_subscription(pg_temp.device(12));
reset role;
select is(
  (select count(*) from public.push_subscriptions where endpoint = pg_temp.device(12))::integer, 0,
  'each one turns off their own'
);
set local role authenticated;
select pg_temp.act_as('ana');
select public.forget_push_subscription();
reset role;
select is(
  (select count(*) from public.push_subscriptions where user_id = pg_temp.person('ana'))::integer, 0,
  'signing out everywhere turns off every device of that person'
);
select isnt(
  (select count(*) from public.push_subscriptions where user_id <> pg_temp.person('ana'))::integer, 0,
  'and nobody else''s'
);

-- ── Sending ─────────────────────────────────────────────────────────────────────────────────────

delete from public.push_subscriptions where user_id <> pg_temp.person('luis');
select pg_temp.forget_notices();
set local role authenticated;
select pg_temp.act_as('ana');
select pg_temp.add(4, 'Café', 9000);
select pg_temp.add(5, 'Pan', 4000);
select throws_ok($$ select * from public.claim_pushes(10) $$, '42501', null, 'only the Worker sends');
select throws_ok(
  $$ select public.finish_pushes('{}', '{}', '{}', '{}', '{}') $$, '42501', null, 'and says how it went'
);
set local role service_role;
select is(
  (select array_agg(facts ->> 'description' || '→' || endpoint order by notification_id)
   from public.claim_pushes(10)),
  array['Café→' || pg_temp.device(1), 'Pan→' || pg_temp.device(1)],
  'the Worker takes what waits, with the device'
);
select is(
  (select count(*) from public.claim_pushes(10))::integer, 0, 'what it took is not taken twice'
);
reset role;
select set_config(
  'test.coffee', (select id::text from public.notifications where facts ->> 'description' = 'Café'), true
);
select set_config(
  'test.bread', (select id::text from public.notifications where facts ->> 'description' = 'Pan'), true
);
set local role service_role;
select public.finish_pushes(
  array[current_setting('test.coffee')::bigint], '{}', array[current_setting('test.bread')::bigint],
  array[pg_temp.device(1)], '{}'
);
reset role;
select is(
  (select push_state from public.notifications where id = current_setting('test.coffee')::bigint),
  'sent', 'one went out'
);
select is(
  (select push_state from public.notifications where id = current_setting('test.bread')::bigint),
  'pending', 'the other goes back to the line'
);
select isnt(
  (select last_sent_at from public.push_subscriptions where endpoint = pg_temp.device(1)), null,
  'the device got something'
);
set local role service_role;
select is(
  (select count(*) from public.claim_pushes(10))::integer, 1, 'the one that waits is taken again'
);
select public.finish_pushes(
  '{}', '{}', '{}', '{}', array[pg_temp.device(1)]
);
reset role;
select is(
  (select count(*) from public.push_subscriptions)::integer, 0, 'a device that no longer exists is forgotten'
);
update public.notifications set push_state = 'sending', push_claimed_at = now() - interval '6 minutes'
where id = current_setting('test.bread')::bigint;
set local role service_role;
select is(
  (select count(*) from public.claim_pushes(10))::integer, 0,
  'with no device left, nothing goes'
);
reset role;
select is(
  (select push_state from public.notifications where id = current_setting('test.bread')::bigint),
  'failed', 'and it says so'
);

-- ── The daily task ──────────────────────────────────────────────────────────────────────────────

update public.notifications set created_at = now() - interval '61 days'
where id = current_setting('test.coffee')::bigint;
update public.notifications set push_state = 'pending', created_at = now() - interval '2 days'
where id = current_setting('test.bread')::bigint;
set local role service_role;
select is(public.forget_old_notifications(), 1, 'notifications last 60 days');
reset role;
select is(
  (select push_state from public.notifications where id = current_setting('test.bread')::bigint),
  'failed', 'a push that waited a whole day no longer goes'
);
set local role authenticated;
select throws_ok(
  $$ select public.forget_old_notifications() $$, '42501', null, 'only the daily task forgets'
);
reset role;

-- ── Live ────────────────────────────────────────────────────────────────────────────────────────

select is(
  (select count(*) from pg_publication_tables
   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications')::integer,
  1, 'the bell changes while the app is open'
);

select * from finish();
rollback;
