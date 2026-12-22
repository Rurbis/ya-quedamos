begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave people and things in the same database: this test counts all of them, so
-- it starts from nothing. The rollback brings them back.
delete from public.plans;
delete from auth.users;
delete from private.receipt_scans;
delete from private.platform_alerts;
delete from private.daily_runs;
update private.scan_settings
  set is_on = true, monthly_per_person = 30, daily_total = 100, paused_until = null;

-- Ana is the author of the app. Luis uses it. Beto is a stranger to both.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com');
update public.profiles set display_name = case id
    when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
    when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
    when 'dddddddd-0000-4000-8000-000000000004' then 'Beto'
  end;
insert into private.platform_admins (user_id) values ('aaaaaaaa-0000-4000-8000-000000000001');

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
create function pg_temp.overview(path text[]) returns jsonb language sql as $$
  select public.platform_overview() #> path
$$;
create function pg_temp.settings() returns private.scan_settings language sql security definer as $$
  select * from private.scan_settings
$$;
create function pg_temp.alert(which text) returns private.platform_alerts
language sql security definer as $$
  select * from private.platform_alerts where kind = which order by id desc limit 1
$$;
create function pg_temp.open_alert(which text) returns void language sql security definer as $$
  insert into private.platform_alerts (kind) values (which)
$$;
grant execute on all functions in schema pg_temp to authenticated, service_role;

select set_config('test.today', private.today_in_mexico()::text, true);

-- ── Who the author is ───────────────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('luis');
select is(public.am_i_platform_admin(), false, 'a person who uses the app is not the author');
select throws_ok(
  'select * from private.platform_admins', '42501', null, 'nobody can see who the author is'
);
select throws_ok(
  $$ insert into private.platform_admins (user_id) values ('bbbbbbbb-0000-4000-8000-000000000002') $$,
  '42501', null, 'nor make themselves the author'
);
select pg_temp.act_as('ana');
select is(public.am_i_platform_admin(), true, 'the author is');
reset role;

set local role anon;
select throws_ok(
  'select public.am_i_platform_admin()', '42501', null, 'without a session nobody asks'
);
reset role;

-- ── Only the author sees the numbers and changes the scans ──────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('luis');
select throws_ok('select public.platform_overview()', 'not_allowed', 'nobody else sees the panel');
select throws_ok(
  'select public.update_scan_settings(false, 30, 100)', 'not_allowed', 'nor turns off the scans'
);
select throws_ok('select public.resume_scans()', 'not_allowed', 'nor ends a pause');
select throws_ok(
  'select public.resolve_platform_alert(1)', 'not_allowed', 'nor closes an alert'
);
select throws_ok('select public.claim_alert_email()', '42501', null, 'nor takes the email');
select throws_ok(
  $$ select public.record_daily_run('{}') $$, '42501', null, 'nor says that the daily task ran'
);
reset role;

-- ── The numbers ─────────────────────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
select pg_temp.act_as('beto');
select public.create_plan('Viaje', '✈️', 'MXN');
select public.archive_plan((select id from public.plans where name = 'Viaje'));
reset role;
-- Luis has turned push on, and has done nothing in a Plan.
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (pg_temp.person('luis'), 'https://fcm.googleapis.com/fcm/send/1', 'B' || repeat('A', 86),
    repeat('Q', 22));
-- Three tickets today and one 40 days ago, which is another month.
insert into private.receipt_scans (user_id, created_at, finished_at, outcome, input_tokens, output_tokens)
values
  (pg_temp.person('ana'), now() - interval '1 minute', now(), 'read', 1200, 300),
  (pg_temp.person('ana'), now() - interval '1 minute', now(), 'not_a_receipt', 1000, 20),
  (pg_temp.person('luis'), now() - interval '1 minute', now(), 'busy', null, null),
  (pg_temp.person('luis'), now() - interval '40 days', now() - interval '40 days', 'read', 1, 1);

set local role authenticated;
select pg_temp.act_as('ana');
select is(
  pg_temp.overview('{people}'),
  '{"accounts": 3, "new": 3, "active": 2}',
  'it counts accounts, new ones, and people who did something'
);
select is(
  pg_temp.overview('{plans}'),
  '{"open": 1, "moving": 1, "archived": 1}',
  'and Plans open, with movement and archived'
);
select is(
  pg_temp.overview('{push}'), '{"devices": 1, "sent": 0, "failed": 0}', 'and devices with push'
);
select is(pg_temp.overview('{scans,today}'), '3', 'tickets asked today');
select is(
  pg_temp.overview('{scans,month}'),
  jsonb_build_object(
    'asked', 3, 'read', 1, 'not_a_receipt', 1, 'busy', 1, 'bad_answer', 0, 'out_of_credit', 0,
    'misconfigured', 0, 'input_tokens', 2200, 'output_tokens', 320
  ),
  'and this month, by how they ended, with the tokens'
);
select is(jsonb_array_length(pg_temp.overview('{scans,days}')), 30, 'the last 30 days');
select is(
  pg_temp.overview('{scans,days,-1}'),
  jsonb_build_object('day', current_setting('test.today')::date, 'asked', 3),
  'the last one is today'
);
select is(
  (select sum((day ->> 'asked')::integer) from jsonb_array_elements(pg_temp.overview('{scans,days}')) as day),
  3::bigint,
  'and the one of 40 days ago is out'
);
select is(
  pg_temp.overview('{scans}') - 'today' - 'month' - 'days' - 'updated_at',
  '{"is_on": true, "paused_until": null, "monthly_per_person": 30, "daily_total": 100}',
  'the settings of the scans'
);
select is(pg_temp.overview('{alerts}'), '[]', 'no alerts');
select is(pg_temp.overview('{daily}'), 'null', 'and the daily task has not run yet');
select ok(
  public.platform_overview()::text !~ '(ana|luis|beto)@|Depa|Viaje|aaaaaaaa|bbbbbbbb',
  'no email, name or id of anybody in it'
);
reset role;

-- ── The switch and the limits ───────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('ana');
select throws_ok(
  'select public.update_scan_settings(true, 101, 100)', 'scan_limits_out_of_range',
  'at most 100 tickets a month per person'
);
select throws_ok(
  'select public.update_scan_settings(true, 30, 501)', 'scan_limits_out_of_range',
  'and 500 a day for everybody'
);
select throws_ok(
  'select public.update_scan_settings(true, -1, 100)', 'scan_limits_out_of_range', 'nothing below 0'
);
select throws_ok(
  'select public.update_scan_settings(null, 30, 100)', 'scan_limits_out_of_range', 'nothing empty'
);
select public.update_scan_settings(false, 10, 50);
select is(
  (select row(is_on, monthly_per_person, daily_total) from pg_temp.settings()),
  row(false, 10, 50),
  'the author changes them'
);

select pg_temp.act_as('luis');
select is(
  (select row(remaining, monthly, refusal) from public.my_scans()),
  row(10, 10, 'scan_off'::text),
  'and everybody sees it at once'
);
select pg_temp.act_as('ana');
select throws_ok(
  $$ select public.start_receipt_scan((select id from public.plans where name = 'Depa')) $$,
  'scan_off',
  'nobody can scan while it is off, not even the author'
);

select public.update_scan_settings(true, 30, 100);
reset role;
update private.scan_settings set paused_until = now() + interval '1 hour';
set local role authenticated;
select pg_temp.act_as('luis');
select is((select refusal from public.my_scans()), 'scan_off', 'a pause stops the scans too');
select pg_temp.act_as('ana');
select isnt(pg_temp.overview('{scans,paused_until}'), 'null', 'the panel says until when');
select public.resume_scans();
select is(pg_temp.overview('{scans,paused_until}'), 'null', 'the author ends it');
select pg_temp.act_as('luis');
select is((select refusal from public.my_scans()), null, 'and people can scan again');
reset role;

-- ── Alerts ──────────────────────────────────────────────────────────────────────────────────────

select pg_temp.open_alert('scan_out_of_credit');
set local role authenticated;
select pg_temp.act_as('ana');
select is(
  pg_temp.overview('{alerts,0}') - 'id' - 'created_at' - 'last_seen_at',
  '{"kind": "scan_out_of_credit", "times": 1, "emailed_at": null}',
  'an open alert is on the panel'
);
select public.resolve_platform_alert((pg_temp.alert('scan_out_of_credit')).id);
select isnt((pg_temp.alert('scan_out_of_credit')).resolved_at, null, 'the author closes it');
select lives_ok(
  format('select public.resolve_platform_alert(%s)', (pg_temp.alert('scan_out_of_credit')).id),
  'closing it again changes nothing'
);
select is(pg_temp.overview('{alerts}'), '[]', 'and it leaves the panel');
reset role;

-- ── The email about them ────────────────────────────────────────────────────────────────────────

set local role service_role;
select is(public.claim_alert_email(), null, 'without an open alert there is no email');
reset role;
select pg_temp.open_alert('scan_misconfigured');
set local role service_role;
select is(
  public.claim_alert_email() - 'claimed_at' #- '{alerts,0,id}' #- '{alerts,0,created_at}',
  '{"to": ["ana@example.com"], "alerts": [{"kind": "scan_misconfigured", "times": 1}]}',
  'a new alert goes to the email of the author'
);
select isnt((pg_temp.alert('scan_misconfigured')).emailed_at, null, 'and is marked as sent');
select is(public.claim_alert_email(), null, 'it is not sent twice');
reset role;
select pg_temp.open_alert('scan_out_of_credit');
set local role service_role;
select is(public.claim_alert_email(), null, 'nor another one before 24 hours');

-- Resend failed: the alert waits for the next try.
reset role;
update private.platform_alerts set emailed_at = now() - interval '25 hours'
  where kind = 'scan_misconfigured';
set local role service_role;
select set_config('test.claimed', public.claim_alert_email()::text, true);
select is(
  (select array_agg(alert ->> 'kind') from jsonb_array_elements(current_setting('test.claimed')::jsonb -> 'alerts') as alert),
  array['scan_out_of_credit'],
  'after 24 hours the one that waited goes, and the one already sent does not'
);
select public.release_alert_email(
  array[(pg_temp.alert('scan_out_of_credit')).id],
  (current_setting('test.claimed')::jsonb ->> 'claimed_at')::timestamptz
);
select is((pg_temp.alert('scan_out_of_credit')).emailed_at, null, 'a failed email is given back');
select isnt(public.claim_alert_email(), null, 'and taken again');
reset role;

delete from private.platform_admins;
update private.platform_alerts set emailed_at = null;
set local role service_role;
select is(public.claim_alert_email(), null, 'without an author there is nobody to write to');
reset role;
select is(
  (select count(*) from private.platform_alerts where emailed_at is not null), 0::bigint,
  'and the alerts wait'
);
insert into private.platform_admins (user_id) values (pg_temp.person('ana'));

-- ── The daily task ──────────────────────────────────────────────────────────────────────────────

insert into private.daily_runs (ran_at, created, paused, photos, forgotten, pushed)
  values (now() - interval '61 days', 0, 0, 0, 0, 0);
set local role service_role;
select public.record_daily_run(
  '{"created": 2, "paused": 1, "photos": 3, "forgotten": 4, "pushed": 5, "failed": ["push"]}'
);
select throws_ok(
  $$ select public.record_daily_run('{"created": 0, "paused": 0, "photos": 0, "forgotten": 0, "pushed": 0, "failed": ["cats"]}') $$,
  '23514', null, 'only steps it has can fail'
);
reset role;
select is(
  (select count(*) from private.daily_runs), 1::bigint, 'runs older than 60 days are forgotten'
);
set local role authenticated;
select pg_temp.act_as('ana');
select is(
  pg_temp.overview('{daily}') - 'ran_at',
  '{"created": 2, "paused": 1, "photos": 3, "forgotten": 4, "pushed": 5, "failed": ["push"], "late": false}',
  'the panel shows the last run'
);
reset role;
update private.daily_runs set ran_at = now() - interval '27 hours';
set local role authenticated;
select pg_temp.act_as('ana');
select is(pg_temp.overview('{daily,late}'), 'true', 'and says when it stopped running');
reset role;

-- ── Deleting the account ────────────────────────────────────────────────────────────────────────

delete from auth.users where id = pg_temp.person('ana');
select is(
  (select count(*) from private.platform_admins), 0::bigint,
  'whoever deletes their account stops being the author'
);

select * from finish();
rollback;
