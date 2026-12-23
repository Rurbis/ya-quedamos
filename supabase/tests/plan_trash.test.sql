begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave Plans in the same database. The rollback brings them back.
delete from public.plans;

-- Ana creates the Plan and Luis is in it. Beto is a stranger.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com');
update public.profiles set display_name = case id
    when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
    when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
    else 'Beto'
  end;

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated',
    'sub', case person
      when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
      when 'luis' then 'bbbbbbbb-0000-4000-8000-000000000002'
      when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
    end)::text, true)
$$;
create function pg_temp.the_plan() returns uuid language sql security definer as $$
  select id from public.plans where name = 'Playa'
$$;
create temporary table links (token text);
grant all on links to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.act_as('ana');
do $$ begin perform public.create_plan('Playa', '🏖️', 'MXN'); end $$;
insert into links select public.create_invite(pg_temp.the_plan(), 7);
reset role;
insert into public.plan_members (plan_id, user_id, display_name, position)
  values (pg_temp.the_plan(), 'bbbbbbbb-0000-4000-8000-000000000002', 'Luis', 1);

-- ── Only an admin ───────────────────────────────────────────────────────────────────────────────
set local role authenticated;
select pg_temp.act_as('ana');
select throws_ok(
  $$ select public.delete_plan_forever(pg_temp.the_plan()) $$, 'plan_not_in_trash',
  'an open Plan does not go away in one step'
);
select lives_ok($$ select public.delete_plan(pg_temp.the_plan()) $$, 'an admin sends a Plan to the trash');

select pg_temp.act_as('luis');
select results_eq(
  'select name, status, trashed_at = now(), created_at = now() from public.my_plans()',
  $$ values ('Playa', 'trashed', true, true) $$, 'everybody in it sees where it is and since when'
);
select throws_ok($$ select public.restore_plan(pg_temp.the_plan()) $$, 'admin_only', 'a member does not bring it back');
select throws_ok($$ select public.delete_plan_forever(pg_temp.the_plan()) $$, 'admin_only', 'nor deletes it for good');

select pg_temp.act_as('beto');
select throws_ok($$ select public.restore_plan(pg_temp.the_plan()) $$, 'plan_not_found', 'for a stranger there is no Plan');
select throws_ok($$ select public.delete_plan_forever(pg_temp.the_plan()) $$, 'plan_not_found', 'to delete either');
select is_empty(
  'select * from public.open_invite((select token from links))', 'and its links do not work'
);
reset role;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
set local role anon;
select throws_ok($$ select public.restore_plan(gen_random_uuid()) $$, '42501', null, 'nobody without an account');
select throws_ok($$ select public.delete_plan_forever(gen_random_uuid()) $$, '42501', null, 'for either of them');
reset role;

-- ── In the trash ────────────────────────────────────────────────────────────────────────────────
update public.plans set trashed_at = now() - interval '29 days' where name = 'Playa';
set local role authenticated;
select pg_temp.act_as('ana');
select throws_ok(
  $$ select public.update_plan(pg_temp.the_plan(), 'X', '🏖️', 'MXN') $$, 'plan_trashed', 'it takes no changes'
);
select throws_ok($$ select public.add_pending_member(pg_temp.the_plan(), 'X') $$, 'plan_trashed', 'nor people');
select throws_ok($$ select public.archive_plan(pg_temp.the_plan()) $$, 'plan_trashed', 'nor is it archived');
select throws_ok(
  $$ select public.create_expense(pg_temp.the_plan(), gen_random_uuid(), 'Agua', 300, current_date, 'food', 'equal',
    '[]', '[]') $$, 'plan_trashed', 'nor has expenses'
);
select lives_ok($$ select public.reopen_plan(pg_temp.the_plan()) $$, 'reopening is for archived ones');
select lives_ok($$ select public.delete_plan(pg_temp.the_plan()) $$, 'deleting it again');
select results_eq(
  'select status, trashed_at from public.my_plans()',
  $$ values ('trashed', now() - interval '29 days') $$, 'changes neither where it is nor its date'
);

-- ── Back ────────────────────────────────────────────────────────────────────────────────────────
select lives_ok($$ select public.restore_plan(pg_temp.the_plan()) $$, 'an admin brings it back');
select results_eq(
  'select status, trashed_at, jsonb_array_length(members) from public.my_plans()',
  $$ values ('active', null::timestamptz, 2) $$, 'open and with its people'
);
select isnt_empty('select * from public.open_invite((select token from links))', 'and its links work again');
select lives_ok($$ select public.restore_plan(pg_temp.the_plan()) $$, 'twice is the same as once');
select results_eq(
  $$ select action from public.activity_log where entity_type = 'plan' order by id $$,
  array['plan.created', 'plan.trashed', 'plan.restored'], 'the history tells it, once each'
);

-- ── For good ────────────────────────────────────────────────────────────────────────────────────
select public.delete_plan(pg_temp.the_plan());
select lives_ok($$ select public.delete_plan_forever(pg_temp.the_plan()) $$, 'from the trash, it goes for good');
select is_empty('select * from public.my_plans()', 'and it is gone');

do $$ begin
  perform public.create_plan('Vencido', '🎉', 'MXN');
  perform public.create_plan('Reciente', '🎉', 'MXN');
  perform public.create_plan('Archivado', '🎉', 'MXN');
  perform public.create_plan('Abierto', '🎉', 'MXN');
  perform public.delete_plan(id) from public.my_plans() where name in ('Vencido', 'Reciente');
  perform public.archive_plan(id) from public.my_plans() where name = 'Archivado';
end $$;
reset role;
update public.plans set trashed_at = now() - interval '30 days' where name = 'Vencido';
update public.plans set trashed_at = now() - interval '29 days 23 hours' where name = 'Reciente';
update public.plans set created_at = now() - interval '1 year', last_activity_at = now() - interval '1 year';
set local role service_role;
select lives_ok('select public.run_daily_tasks()', 'the daily task runs');
reset role;
select set_eq(
  'select name from public.plans', array['Reciente', 'Archivado', 'Abierto'],
  'and empties only what has been in the trash for 30 days'
);

select throws_ok(
  $$ update public.plans set status = 'trashed' where name = 'Abierto' $$, '23514', null,
  'a Plan in the trash always has its date'
);

select * from finish();
rollback;
