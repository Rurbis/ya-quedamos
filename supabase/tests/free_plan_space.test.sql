begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from private.platform_alerts;
delete from private.platform_admins;

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com');
insert into private.platform_admins (user_id) values ('aaaaaaaa-0000-4000-8000-000000000001');

create function pg_temp.act_as(who uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', who)::text, true)
$$;
create function pg_temp.open_alerts() returns text[] language sql security definer as $$
  select coalesce(array_agg(kind order by kind), '{}')
  from private.platform_alerts where resolved_at is null
$$;
grant execute on all functions in schema pg_temp to authenticated, service_role;

-- ── The real numbers ────────────────────────────────────────────────────────────────────────────

select is(
  (private.free_plan_space() #>> '{database,used}')::bigint, pg_database_size(current_database()),
  'it measures the database'
);
select is(private.free_plan_space() #>> '{database,limit}', '524288000', 'against its 500 MB');
select is(private.free_plan_space() #>> '{photos,limit}', '1073741824', 'and the photos against 1 GB');
select set_config('test.photos', private.free_plan_space() #>> '{photos,used}', true);
insert into storage.objects (bucket_id, name, metadata) values
  ('receipts', 'space/one.jpg', '{"size": 1000}'),
  ('avatars', 'space/two.webp', '{"size": 24}'),
  ('avatars', 'space/unfinished.webp', null);
select is(
  (private.free_plan_space() #>> '{photos,used}')::bigint,
  current_setting('test.photos')::bigint + 1024,
  'the photos of every bucket count'
);

-- ── Who sees them ───────────────────────────────────────────────────────────────────────────────

set local role authenticated;
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select throws_ok('select public.platform_overview()', 'not_allowed', 'only the author sees the panel');
select throws_ok('select private.platform_numbers()', '42501', null, 'by any road');
select throws_ok('select public.run_daily_tasks()', '42501', null, 'nobody runs the daily task');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is(
  public.platform_overview() #>> '{space,database,limit}', '524288000', 'the panel shows the space'
);
select ok(public.platform_overview() ? 'people', 'next to the numbers it already had');
reset role;

-- ── The alerts ──────────────────────────────────────────────────────────────────────────────────

-- A platform as full as the test says.
create function pg_temp.fill(database_used numeric, photos_used numeric) returns void
language plpgsql as $$
begin
  execute format($body$
    create or replace function private.free_plan_space() returns jsonb
    language sql stable security definer set search_path = '' as
    'select jsonb_build_object(
       ''database'', jsonb_build_object(''used'', %s, ''limit'', 100),
       ''photos'', jsonb_build_object(''used'', %s, ''limit'', 100))'
  $body$, database_used, photos_used);
end;
$$;

select pg_temp.fill(79, 79);
set local role service_role;
select is(
  (select array_agg(key order by key) from jsonb_object_keys(public.run_daily_tasks()) as key),
  array['created', 'paused', 'receipts'],
  'the daily task answers what it did before'
);
reset role;
select is(pg_temp.open_alerts(), '{}', 'under 80 % there is nothing to say');

select pg_temp.fill(80, 79);
select lives_ok('select public.run_daily_tasks()', 'the next day the database reached 80 %');
select is(pg_temp.open_alerts(), array['database_almost_full'], 'the author has to know');
select lives_ok('select public.run_daily_tasks()', 'a day later it is the same');
select is(
  (select array_agg(times) from private.platform_alerts), array[1], 'it is still one alert, once'
);
set local role service_role;
select is(
  public.claim_alert_email() #>> '{alerts,0,kind}', 'database_almost_full', 'and it goes by email'
);
reset role;

select pg_temp.fill(50, 95);
select lives_ok('select public.run_daily_tasks()', 'there is room in the database, but not for photos');
select is(pg_temp.open_alerts(), array['photos_almost_full'], 'the first one closes by itself');

update private.platform_alerts set resolved_at = now() where resolved_at is null;
select lives_ok('select public.run_daily_tasks()', 'the author closed it without making room');
select is(pg_temp.open_alerts(), array['photos_almost_full'], 'it comes back the next day');

insert into private.platform_alerts (kind) values ('scan_misconfigured');
select pg_temp.fill(1, 1);
select lives_ok('select public.run_daily_tasks()', 'with room for everything');
select is(pg_temp.open_alerts(), array['scan_misconfigured'], 'the alerts about the AI stay');

select * from finish();
rollback;
