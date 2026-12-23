begin;
create extension if not exists pgtap with schema extensions;
select plan(90);

-- The end-to-end tests leave Plans in the same database. The rollback brings them back.
delete from public.plans;

-- Ana creates the Plan, Luis and Sofía are in it, Beto is a stranger.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'sofia@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com');
update public.profiles set display_name = case id
    when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
    when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
    when 'cccccccc-0000-4000-8000-000000000003' then 'Sofía'
  end
  where id <> 'dddddddd-0000-4000-8000-000000000004';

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
-- The Plan and its members by name, whoever is asking.
create function pg_temp.the_plan() returns uuid language sql security definer as $$
  select id from public.plans where name in ('Playa', 'Playa 2') limit 1
$$;
create function pg_temp.member(who text) returns uuid language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.the_plan() and display_name = who
$$;
grant execute on function pg_temp.act_as(text), pg_temp.the_plan(), pg_temp.member(text) to authenticated;

set local role authenticated;

-- ── Creating ────────────────────────────────────────────────────────────────────────────────────
select pg_temp.act_as('beto');
select throws_ok(
  $$ select public.create_plan('Playa', '🏖️', 'MXN') $$, 'profile_incomplete', 'a Plan needs somebody with a name'
);
reset role;
update public.profiles set display_name = 'Beto' where id = 'dddddddd-0000-4000-8000-000000000004';
set local role authenticated;

select pg_temp.act_as('ana');
select lives_ok($$ select public.create_plan('Playa', '🏖️', 'MXN') $$, 'anyone with a name creates a Plan');
select results_eq(
  $$ select name, emoji, currency, status, has_movements, members #- '{0,id}' from public.my_plans() $$,
  $$ values ('Playa', '🏖️', 'MXN', 'active', false, jsonb_build_array(jsonb_build_object(
    'user_id', 'aaaaaaaa-0000-4000-8000-000000000001', 'name', 'Ana', 'photo', null, 'role', 'admin',
    'status', 'active', 'position', 0, 'balance_minor', 0))) $$,
  'it shows in their list, with them as admin'
);
select results_eq(
  'select display_name, role, status, position from public.plan_members',
  $$ values ('Ana', 'admin', 'active', 0) $$, 'they are its first member'
);
select throws_ok($$ select public.create_plan('', '🏖️', 'MXN') $$, '23514', null, 'the name is not empty');
select throws_ok($$ select public.create_plan(' Playa', '🏖️', 'MXN') $$, '23514', null, 'nor starts with a space');
select throws_ok(
  $$ select public.create_plan(repeat('a', 51), '🏖️', 'MXN') $$, '23514', null, 'nor has 51 characters'
);
select lives_ok($$ select public.create_plan(repeat('ñ', 50), '🇲🇽', 'JPY') $$, 'it can have 50');
select throws_ok($$ select public.create_plan('Playa', 'hola', 'MXN') $$, '23514', null, 'an emoji is not a word');
select throws_ok($$ select public.create_plan('Playa', '<b>', 'MXN') $$, '23514', null, 'an emoji is not code');
select throws_ok($$ select public.create_plan('Playa', '🏖️', 'XXX') $$, '23514', null, 'only known currencies');

-- ── Who is in ───────────────────────────────────────────────────────────────────────────────────
reset role;
insert into public.plan_members (plan_id, user_id, display_name, position) values
  (pg_temp.the_plan(), 'bbbbbbbb-0000-4000-8000-000000000002', 'Luis', 1),
  (pg_temp.the_plan(), 'cccccccc-0000-4000-8000-000000000003', 'Sofía', 2);
set local role authenticated;
select lives_ok($$ select public.add_pending_member(pg_temp.the_plan(), 'Tío Juan') $$, 'an admin adds somebody without an account');
select results_eq(
  $$ select user_id, role, position from public.plan_members where display_name = 'Tío Juan' $$,
  $$ values (null::uuid, 'member', 3) $$, 'who waits as a member without an account'
);
select throws_ok(
  $$ select public.add_pending_member(pg_temp.the_plan(), 'Juan ') $$, '23514', null, 'names follow the same rules'
);

-- ── Strangers ───────────────────────────────────────────────────────────────────────────────────
select pg_temp.act_as('beto');
select is_empty('select * from public.plans', 'a stranger reads no Plan');
select is_empty('select * from public.plan_members', 'a stranger reads no members');
select is_empty('select * from public.activity_log', 'a stranger reads no activity');
select is_empty('select * from public.my_plans()', 'a stranger has an empty list');
select is_empty('select * from public.my_plans(pg_temp.the_plan())', 'even when they know the Plan');
select throws_ok($$ select public.update_plan(pg_temp.the_plan(), 'X', '🏖️', 'MXN') $$, 'plan_not_found', 'a stranger does not edit it');
select throws_ok($$ select public.archive_plan(pg_temp.the_plan()) $$, 'plan_not_found', 'nor archives it');
select throws_ok($$ select public.reopen_plan(pg_temp.the_plan()) $$, 'plan_not_found', 'nor reopens it');
select throws_ok($$ select public.delete_plan(pg_temp.the_plan()) $$, 'plan_not_found', 'nor deletes it');
select throws_ok($$ select public.add_pending_member(pg_temp.the_plan(), 'X') $$, 'plan_not_found', 'nor adds people');
select throws_ok($$ select public.leave_plan(pg_temp.the_plan()) $$, 'plan_not_found', 'nor leaves it');
select throws_ok(
  $$ select public.archive_plan('00000000-0000-4000-8000-000000000000') $$, 'plan_not_found',
  'a Plan that does not exist gives the same answer'
);

-- ── Members who are not admins ──────────────────────────────────────────────────────────────────
select pg_temp.act_as('luis');
select results_eq('select name from public.plans', array['Playa'], 'a member reads only their Plans');
select is((select count(*) from public.plan_members), 4::bigint, 'and who is in them');
select throws_ok($$ select public.update_plan(pg_temp.the_plan(), 'X', '🏖️', 'MXN') $$, 'admin_only', 'a member does not edit the Plan');
select throws_ok($$ select public.archive_plan(pg_temp.the_plan()) $$, 'admin_only', 'nor archives it');
select throws_ok($$ select public.reopen_plan(pg_temp.the_plan()) $$, 'admin_only', 'nor reopens it');
select throws_ok($$ select public.delete_plan(pg_temp.the_plan()) $$, 'admin_only', 'nor deletes it');
select throws_ok($$ select public.add_pending_member(pg_temp.the_plan(), 'X') $$, 'admin_only', 'nor adds people');
select throws_ok(
  $$ select public.rename_pending_member(pg_temp.the_plan(), pg_temp.member('Tío Juan'), 'X') $$, 'admin_only', 'nor renames them'
);
select throws_ok(
  $$ select public.set_member_role(pg_temp.the_plan(), pg_temp.member('Luis'), 'admin') $$, 'admin_only', 'nor makes themselves admin'
);
select throws_ok(
  $$ select public.remove_member(pg_temp.the_plan(), pg_temp.member('Sofía')) $$, 'admin_only', 'nor removes people'
);
select throws_ok($$ update public.plans set name = 'X' $$, '42501', null, 'the tables take no changes by hand: Plans');
select throws_ok($$ update public.plan_members set role = 'admin' $$, '42501', null, 'members');
select throws_ok($$ insert into public.plan_members (plan_id, display_name, position) values (pg_temp.the_plan(), 'X', 9) $$, '42501', null, 'new members');
select throws_ok($$ delete from public.activity_log $$, '42501', null, 'the activity is not erased');
select throws_ok($$ update public.activity_log set action = 'x' $$, '42501', null, 'nor rewritten');
select throws_ok(
  $$ insert into public.activity_log (plan_id, action, entity_type, entity_id) values (pg_temp.the_plan(), 'x', 'plan', pg_temp.the_plan()) $$,
  '42501', null, 'nor invented'
);

-- ── Admins ──────────────────────────────────────────────────────────────────────────────────────
select pg_temp.act_as('ana');
select lives_ok($$ select public.update_plan(pg_temp.the_plan(), 'Playa 2', '🌴', 'USD') $$, 'an admin edits the Plan');
select results_eq(
  $$ select changes from public.activity_log where action = 'plan.updated' $$,
  $$ values ('{"name": ["Playa", "Playa 2"], "emoji": ["🏖️", "🌴"], "currency": ["MXN", "USD"]}'::jsonb) $$,
  'and what changed stays written'
);
select lives_ok($$ select public.update_plan(pg_temp.the_plan(), 'Playa 2', '🌴', 'USD') $$, 'saving without changes is fine');
select is((select count(*) from public.activity_log where action = 'plan.updated'), 1::bigint, 'and is not news');
select lives_ok($$ select public.rename_pending_member(pg_temp.the_plan(), pg_temp.member('Tío Juan'), 'Juan') $$, 'an admin renames somebody without an account');
select throws_ok(
  $$ select public.rename_pending_member(pg_temp.the_plan(), pg_temp.member('Luis'), 'Lucho') $$, 'member_has_account', 'but not somebody with one'
);
select throws_ok(
  $$ select public.set_member_role(pg_temp.the_plan(), pg_temp.member('Juan'), 'admin') $$, 'member_without_account', 'an admin needs an account'
);
select throws_ok(
  $$ select public.set_member_role(pg_temp.the_plan(), pg_temp.member('Ana'), 'member') $$, 'last_admin', 'the last admin stays'
);
select throws_ok(
  $$ select public.set_member_role(pg_temp.the_plan(), pg_temp.member('Luis'), 'owner') $$, '23514', null, 'there are only two roles'
);
select throws_ok($$ select public.leave_plan(pg_temp.the_plan()) $$, 'last_admin', 'and does not leave');
select throws_ok(
  $$ select public.remove_member(pg_temp.the_plan(), pg_temp.member('Ana')) $$, 'use_leave_plan', 'nobody removes themselves'
);
select throws_ok(
  $$ select public.remove_member(pg_temp.the_plan(), gen_random_uuid()) $$, 'member_not_found', 'only people of this Plan'
);
select lives_ok($$ select public.set_member_role(pg_temp.the_plan(), pg_temp.member('Luis'), 'admin') $$, 'an admin names another');

select pg_temp.act_as('luis');
select throws_ok(
  $$ select public.set_member_role(pg_temp.the_plan(), pg_temp.member('Ana'), 'member') $$, 'creator_protected', 'nobody demotes who created the Plan'
);
select throws_ok(
  $$ select public.remove_member(pg_temp.the_plan(), pg_temp.member('Ana')) $$, 'creator_protected', 'nor removes them'
);

-- A debt keeps people in.
reset role;
create or replace function private.member_balances(plan uuid)
returns table (member_id uuid, balance_minor bigint) language sql stable security definer set search_path = '' as $$
  select id, case display_name when 'Ana' then 500 when 'Sofía' then -500 else 0 end::bigint
  from public.plan_members where plan_id = plan
$$;
set local role authenticated;
select pg_temp.act_as('sofia');
select results_eq(
  $$ select (member ->> 'balance_minor')::int, member ->> 'id' = my_member_id::text
     from public.my_plans(), jsonb_array_elements(members) as member $$,
  $$ values (500, false), (0, false), (-500, true), (0, false) $$, 'the list says how each member stands'
);
select throws_ok($$ select public.leave_plan(pg_temp.the_plan()) $$, 'balance_not_zero', 'whoever owes does not leave');
select pg_temp.act_as('luis');
select throws_ok(
  $$ select public.remove_member(pg_temp.the_plan(), pg_temp.member('Sofía')) $$, 'balance_not_zero', 'nor is removed'
);
reset role;
create or replace function private.member_balances(plan uuid)
returns table (member_id uuid, balance_minor bigint) language sql stable security definer set search_path = '' as $$
  select id, 0::bigint from public.plan_members where plan_id = plan
$$;
set local role authenticated;

select lives_ok($$ select public.remove_member(pg_temp.the_plan(), pg_temp.member('Sofía')) $$, 'an admin removes somebody who is even');
select pg_temp.act_as('sofia');
select is_empty('select * from public.plans', 'who was removed reads nothing any more');
select is_empty('select * from public.plan_members', 'not even who is in it');

-- ── Archived ────────────────────────────────────────────────────────────────────────────────────
select pg_temp.act_as('luis');
select lives_ok($$ select public.archive_plan(pg_temp.the_plan()) $$, 'an admin archives the Plan');
select is((select status from public.plans), 'archived', 'it stays in sight');
select throws_ok($$ select public.update_plan(pg_temp.the_plan(), 'X', '🏖️', 'MXN') $$, 'plan_archived', 'but takes no changes');
select throws_ok($$ select public.add_pending_member(pg_temp.the_plan(), 'X') $$, 'plan_archived', 'nor new people');
select throws_ok(
  $$ select public.remove_member(pg_temp.the_plan(), pg_temp.member('Juan')) $$, 'plan_archived', 'nor fewer'
);
select lives_ok($$ select public.reopen_plan(pg_temp.the_plan()) $$, 'until it opens again');
select lives_ok($$ select public.add_pending_member(pg_temp.the_plan(), 'Pepe') $$, 'then it takes changes');

-- ── The most it holds ───────────────────────────────────────────────────────────────────────────
select lives_ok(
  $$ select public.add_pending_member(pg_temp.the_plan(), 'Persona ' || n) from generate_series(1, 46) n $$,
  'a Plan holds 50 people'
);
select throws_ok($$ select public.add_pending_member(pg_temp.the_plan(), 'Una más') $$, 'plan_full', 'and not 51');

-- ── Names and photos ────────────────────────────────────────────────────────────────────────────
update public.profiles set display_name = 'Luis P.',
  avatar_path = 'bbbbbbbb-0000-4000-8000-000000000002/11111111-2222-4333-8444-555555555555.jpg';
reset role;
insert into storage.objects (bucket_id, name) values
  ('avatars', 'bbbbbbbb-0000-4000-8000-000000000002/11111111-2222-4333-8444-555555555555.jpg');
set local role authenticated;
select pg_temp.act_as('ana');
select results_eq(
  $$ select display_name, avatar_path from public.plan_members where position = 1 $$,
  $$ values ('Luis P.', 'bbbbbbbb-0000-4000-8000-000000000002/11111111-2222-4333-8444-555555555555.jpg') $$,
  'a new name and photo reach every Plan'
);
select is((select count(*) from public.profiles), 1::bigint, 'the profile of others stays closed');
select is((select count(*) from storage.objects), 1::bigint, 'members see each other''s photos');
select pg_temp.act_as('beto');
select is_empty('select * from storage.objects', 'a stranger does not');

-- ── Deleting an account ─────────────────────────────────────────────────────────────────────────
reset role;
update public.plan_members set role = 'member' where display_name = 'Luis P.';
delete from auth.users where email = 'ana@example.com';
select results_eq(
  $$ select user_id, avatar_path, role, status from public.plan_members where display_name = 'Usuario eliminado' $$,
  $$ values (null::uuid, null::text, 'member', 'deleted') $$, 'a deleted account leaves only its place'
);
select is((select role from public.plan_members where display_name = 'Luis P.'), 'admin', 'the Plan gets another admin');
select is((select count(*) from public.plans), 1::bigint, 'a Plan nobody could open goes away');
select is((select created_by from public.plans), null, 'the Plan forgets who created it');

set local role authenticated;
select pg_temp.act_as('luis');
select throws_ok($$ select public.leave_plan(pg_temp.the_plan()) $$, 'only_account', 'the only person with an account stays');
select lives_ok($$ select public.delete_plan(pg_temp.the_plan()) $$, 'or deletes the Plan');
select is((select status from public.my_plans()), 'trashed', 'which waits in the trash (plan_trash.test.sql)');
select lives_ok(
  $$ select public.create_plan('Plan ' || n, '🎉', 'MXN') from generate_series(1, 20) n $$, '20 Plans a day'
);
select throws_ok($$ select public.create_plan('Plan', '🎉', 'MXN') $$, 'too_many_plans', 'and not one more');

-- ── Nobody signed in ────────────────────────────────────────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok('select * from public.plans', '42501', null, 'without a session no Plan is read');
select throws_ok('select * from public.plan_members', '42501', null, 'nor its members');
select throws_ok('select * from public.activity_log', '42501', null, 'nor its activity');
select throws_ok('select * from public.my_plans()', '42501', null, 'nor a list');
select throws_ok($$ select public.create_plan('X', '🎉', 'MXN') $$, '42501', null, 'nor is one created');

select * from finish();
rollback;
