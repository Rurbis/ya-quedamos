begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;
delete from public.notification_settings;

-- Ana creates the Plan and Luis is in it. Pepe has no account. Beto is a stranger who wants to come in.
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
create function pg_temp.plan() returns uuid language sql security definer as $$
  select id from public.plans where name = 'Depa'
$$;
create function pg_temp.member(who text) returns uuid language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.plan() and display_name = who
$$;
create function pg_temp.request() returns uuid language sql security definer as $$
  select id from public.join_requests where plan_id = pg_temp.plan() and status = 'pending'
$$;

-- The messages go to a table with a part for each day, which only exists once somebody has listened that
-- day. Here they stay in one of our own, which works any day. The end-to-end tests send them for real.
create temporary table told (person text);
create function pg_temp.heard() returns text language sql as $$
  with gone as (delete from told returning person)
  select coalesce(string_agg(distinct person, ', ' order by person), 'nobody') from gone
$$;
select matches(
  pg_get_functiondef('private.tell(uuid[])'::regprocedure),
  $$realtime\.send\('\{\}', 'changed', 'person:' \|\| person::text, true\)$$,
  'the message is private and says nothing about the change'
);
create or replace function private.tell(people uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into pg_temp.told
    select profile.display_name
    from unnest(people) as person
    join public.profiles as profile on profile.id = person;
end;
$$;

-- ── Who hears of what ───────────────────────────────────────────────────────────────────────────

select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
select public.add_pending_member(pg_temp.plan(), 'Pepe');
select is(pg_temp.heard(), 'Ana', 'whoever makes a change hears of it on their other devices');

select set_config('test.token', public.create_invite(pg_temp.plan(), 7), true);
select pg_temp.heard();
select pg_temp.act_as('luis');
select public.request_to_join(current_setting('test.token'));
select is(pg_temp.heard(), 'Ana, Luis', 'the admins hear that somebody wants to come in');

select pg_temp.act_as('ana');
select public.approve_join_request(pg_temp.plan(), pg_temp.request());
select is(pg_temp.heard(), 'Ana, Luis', 'and whoever asked, that they are in');

-- With every notice off, the screen still has to change.
select public.save_notification_settings(
  false, false, false, false, false, false, false, false
);
select pg_temp.act_as('luis');
create function pg_temp.expense(amount bigint) returns void language sql as $$
  select public.create_expense(
    pg_temp.plan(), 'eeeeeeee-0000-4000-8000-000000000001', 'Tacos', amount, private.today_in_mexico(),
    'food', 'equal',
    jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Luis'), 'amount_minor', amount)),
    jsonb_build_array(
      jsonb_build_object('member_id', pg_temp.member('Ana'), 'value', 1),
      jsonb_build_object('member_id', pg_temp.member('Luis'), 'value', 1)))
$$;
select pg_temp.expense(10000);
select is(pg_temp.heard(), 'Ana, Luis', 'an expense is told also to who has the notices off');
select is(
  (select count(*) from public.notifications where user_id = pg_temp.person('ana') and kind = 'expense_added')::integer,
  0, 'without a notice'
);
select public.delete_expense(pg_temp.plan(), 'eeeeeeee-0000-4000-8000-000000000001');
select is(pg_temp.heard(), 'Ana, Luis', 'so is what has no notice at all, such as deleting it');

select pg_temp.act_as('ana');
select public.restore_expense(pg_temp.plan(), 'eeeeeeee-0000-4000-8000-000000000001');
select pg_temp.heard();
select pg_temp.act_as('luis');
select public.remind_debt(pg_temp.plan(), pg_temp.member('Ana'));
select is(pg_temp.heard(), 'nobody', 'a reminder that Ana turned off does not reach her screen');
select pg_temp.act_as('ana');
select public.save_notification_settings(false, false, false, false, true, false, false, false);
delete from public.debt_reminders;
select pg_temp.act_as('luis');
select public.remind_debt(pg_temp.plan(), pg_temp.member('Ana'));
select is(pg_temp.heard(), 'Ana', 'the one that she wants does');

-- Beto asks to come in. Luis is not an admin, so it is not up to him.
select pg_temp.act_as('beto');
select public.request_to_join(current_setting('test.token'));
select is(pg_temp.heard(), 'Ana, Beto', 'only the admins hear of a request');
select public.cancel_join_request(pg_temp.request());
select is(pg_temp.heard(), 'Ana, Beto', 'and that it was taken back');
select public.request_to_join(current_setting('test.token'));
select pg_temp.act_as('ana');
select pg_temp.heard();
select public.reject_join_request(pg_temp.plan(), pg_temp.request());
select is(pg_temp.heard(), 'Ana, Beto', 'whoever asked hears that the answer is no');

-- Luis owes nothing and is owed, so first the expense goes away.
select public.delete_expense(pg_temp.plan(), 'eeeeeeee-0000-4000-8000-000000000001');
select pg_temp.heard();
select public.remove_member(pg_temp.plan(), pg_temp.member('Luis'));
select is(pg_temp.heard(), 'Ana, Luis', 'who was taken out hears it too');
select public.add_pending_member(pg_temp.plan(), 'Memo');
select is(pg_temp.heard(), 'Ana', 'and nothing else after that');

-- ── Who may listen ──────────────────────────────────────────────────────────────────────────────

select policies_are('realtime', 'messages', array['People listen to their own channel']);
select policy_cmd_is(
  'realtime', 'messages', 'People listen to their own channel', 'select', 'listening, never sending'
);
select policy_roles_are(
  'realtime', 'messages', 'People listen to their own channel', array['authenticated'],
  'only with an account'
);
select matches(
  (select qual from pg_policies where schemaname = 'realtime' and tablename = 'messages'),
  'realtime\.topic\(\).*''person:''.*auth\.uid\(\)', 'each one their own channel'
);
select is(
  (select count(*) from pg_publication_tables where pubname = 'supabase_realtime')::integer,
  0, 'no table is sent to the apps row by row'
);
select is(
  (select relrowsecurity from pg_class where oid = 'realtime.messages'::regclass), true,
  'the rules of the channels are on'
);

set local role authenticated;
select throws_ok(
  $$ select private.tell(array[pg_temp.person('ana')]) $$, '42501', null, 'the app cannot send messages'
);
reset role;

select * from finish();
rollback;
