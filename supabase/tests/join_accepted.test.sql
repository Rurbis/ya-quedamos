-- Whoever asked to come in hears of it when an admin lets them in (SPEC-notifications §3).
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'eva@example.com');
update public.profiles set display_name = case id
    when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
    when 'dddddddd-0000-4000-8000-000000000004' then 'Beto'
    when 'eeeeeeee-0000-4000-8000-000000000005' then 'Eva'
  end;

create function pg_temp.person(who text) returns uuid language sql immutable as $$
  select (case who
    when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
    when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
    when 'eva' then 'eeeeeeee-0000-4000-8000-000000000005'
  end)::uuid
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', pg_temp.person(who))::text, true)
$$;
create function pg_temp.the_plan() returns uuid language sql security definer as $$
  select id from public.plans where name = 'Depa'
$$;
create function pg_temp.request(who text) returns uuid language sql security definer as $$
  select id from public.join_requests where user_id = pg_temp.person(who) and status = 'pending'
$$;
create temp table links (token text not null);
grant all on links to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
insert into links select public.create_invite(pg_temp.the_plan(), 7);

select pg_temp.act_as('beto');
select public.request_to_join((select token from links));
select is_empty('select * from public.notifications', 'asking says nothing to whoever asks');

select pg_temp.act_as('ana');
select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('beto'));
select is(
  (select count(*) from public.notifications where kind = 'join_accepted'), 0::bigint,
  'the admin does not hear of what they did'
);

select pg_temp.act_as('beto');
select results_eq(
  $$ select kind, plan_id, facts ->> 'actor', facts ->> 'plan', push_state from public.notifications $$,
  $$ values ('join_accepted', pg_temp.the_plan(), 'Ana', 'Depa', 'none') $$,
  'whoever asked hears that they are in, and who let them in'
);

-- Turned away: they see it when they look, nothing rings.
select pg_temp.act_as('eva');
select public.request_to_join((select token from links));
select pg_temp.act_as('ana');
select public.reject_join_request(pg_temp.the_plan(), pg_temp.request('eva'));
select pg_temp.act_as('eva');
select is_empty('select * from public.notifications', 'being turned away does not ring');

-- It belongs to the group of the requests, with its two channels. Eva needs another link to ask again.
select pg_temp.act_as('ana');
delete from links;
insert into links select public.create_invite(pg_temp.the_plan(), 7);
select pg_temp.act_as('eva');
select public.save_notification_settings(
  expenses_bell => true, expenses_push => true, payments_bell => true, payments_push => true,
  reminders_bell => true, reminders_push => true, requests_bell => false, requests_push => false
);
select public.request_to_join((select token from links));
select pg_temp.act_as('ana');
select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('eva'));
select pg_temp.act_as('eva');
select is_empty('select * from public.notifications', 'nor does it ring for who turned the group off');
select is(
  (select count(*) from public.my_plans()), 1::bigint, 'who is in the Plan all the same'
);

reset role;
select is(private.notification_group('join_accepted'), 'requests', 'its group');
select is(
  has_function_privilege('authenticated', 'private.notify_join_accepted()', 'execute'), false,
  'nobody calls it by hand'
);

select * from finish();
rollback;
