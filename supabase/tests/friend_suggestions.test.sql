begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;
delete from public.notifications;
delete from public.friendships;
delete from public.friend_requests;

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'sofia@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'dani@example.com');
create temp table people as
  select id, split_part(email, '@', 1) as who from auth.users where email like '%@example.com';
update public.profiles
  set display_name = initcap(people.who)
  from people where people.id = profiles.id;

create function pg_temp.person(who text) returns uuid language sql security definer as $$
  select id from pg_temp.people where people.who = person.who
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', pg_temp.person(who))::text, true)
$$;
-- Puts somebody in a Plan that already exists.
create function pg_temp.join_plan(who text, plan text, at integer, place text default 'active')
returns void language sql security definer as $$
  insert into public.plan_members (plan_id, user_id, display_name, position, status)
    select plans.id, pg_temp.person(who), initcap(who), at, place
    from public.plans where plans.name = plan
$$;
-- Everybody that is suggested, in order.
create function pg_temp.suggested() returns text language sql as $$
  select coalesce(string_agg(name, ', '), 'nobody') from public.friend_suggestions()
$$;
grant select on people to authenticated;
do $$
declare
  helper regprocedure;
begin
  for helper in select oid from pg_proc where pronamespace = pg_my_temp_schema() loop
    execute format('grant execute on function %s to authenticated', helper);
  end loop;
end $$;

select ok(
  not has_function_privilege('anon', 'public.friend_suggestions()', 'execute')
    and not has_function_privilege('anon', 'private.appears_in_my_plans(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.appears_in_my_plans(uuid)', 'execute'),
  'only with an account, and the inner function is out of reach'
);

-- Ana shares two Plans with Luis, one with Sofía and one that Beto left. Dani is in none of hers.
select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
select public.create_plan('Playa', '🏖️', 'MXN');
select pg_temp.join_plan('luis', 'Depa', 1);
select pg_temp.join_plan('luis', 'Playa', 1);
select pg_temp.join_plan('sofia', 'Playa', 2);
select pg_temp.join_plan('beto', 'Depa', 2, 'left');
select pg_temp.act_as('dani');
select public.create_plan('Cena', '🌮', 'MXN');
update public.plans set last_activity_at = now() - interval '2 days' where name = 'Depa';
update public.plans set last_activity_at = now() - interval '1 day' where name = 'Playa';

select pg_temp.act_as('ana');
set local role authenticated;

-- ── Who is suggested ────────────────────────────────────────────────────────────────────────────

select results_eq(
  $$ select name, plans_in_common, last_plan, request_id is null from public.friend_suggestions() $$,
  $$ values ('Luis', 2, 'Playa', true), ('Sofia', 1, 'Playa', true), ('Beto', 1, 'Depa', true) $$,
  'those of her Plans, first who shares more and then the latest ones, also who already left'
);
select is(
  (select count(*)::integer from public.person_profile(pg_temp.person('beto'))), 1,
  'somebody who left her Plan still has a profile'
);
select is(public.ask_to_be_friends(pg_temp.person('beto')), 'sent', 'and can be asked');
select is(
  (select request_id is not null from public.friend_suggestions() where name = 'Beto'), true,
  'who was asked stays, with the request to take it back'
);
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('dani')), 'person_not_found',
  'somebody who was never in a Plan of hers cannot be asked'
);

select pg_temp.act_as('dani');
select is(pg_temp.suggested(), 'nobody', 'a Plan alone suggests nobody');

-- It goes one way: Beto no longer sees who is in the Plan he left, except who asked him.
select pg_temp.act_as('beto');
select is(pg_temp.suggested(), 'nobody', 'whoever left a Plan gets nobody of it');
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('luis')), 'person_not_found',
  'nor can they ask those who stayed'
);
select is(
  (select count(*)::integer from public.person_profile(pg_temp.person('luis'))), 0,
  'nor see who they are'
);

-- ── Who is not ──────────────────────────────────────────────────────────────────────────────────

select pg_temp.act_as('luis');
select is(public.ask_to_be_friends(pg_temp.person('ana')), 'sent', 'Luis asks Ana');
select pg_temp.act_as('ana');
select is(pg_temp.suggested(), 'Sofia, Beto', 'who asked her waits in the requests, not here');
select is(public.ask_to_be_friends(pg_temp.person('luis')), 'friends', 'she wants it too');
select is(pg_temp.suggested(), 'Sofia, Beto', 'a friend is not suggested');

select pg_temp.act_as('sofia');
select lives_ok($$ select public.set_takes_requests(false) $$, 'Sofía wants no requests');
select pg_temp.act_as('ana');
select is(pg_temp.suggested(), 'Beto', 'so nobody gets her suggested');
select pg_temp.act_as('sofia');
select lives_ok($$ select public.set_takes_requests(true) $$, 'until she wants them again');
select lives_ok(
  format('select public.block_person(%L)', pg_temp.person('ana')), 'she blocks Ana'
);
select is(pg_temp.suggested(), 'Luis', 'whom she no longer gets suggested');
select pg_temp.act_as('ana');
select is(pg_temp.suggested(), 'Sofia, Beto', 'Ana sees no difference');
select is(public.ask_to_be_friends(pg_temp.person('sofia')), 'sent', 'not even when she asks');

select lives_ok(
  format('select public.block_person(%L)', pg_temp.person('beto')),
  'somebody who left can be blocked too'
);
select is(pg_temp.suggested(), 'Sofia', 'and is not suggested any more');

reset role;
update public.plans set status = 'archived' where name = 'Playa';
set local role authenticated;
select is(pg_temp.suggested(), 'Sofia', 'an archived Plan counts');
reset role;
update public.plans set status = 'trashed', trashed_at = now() where name = 'Playa';
set local role authenticated;
select is(pg_temp.suggested(), 'nobody', 'one in the trash does not');

select * from finish();
rollback;
