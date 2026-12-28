begin;
create extension if not exists pgtap with schema extensions;
select plan(103);

-- The end-to-end tests leave Plans in the same database. The rollback brings them back.
delete from public.plans;

-- Ana and Luis are admins, Sofía is a member, Beto and Dani have the link.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'sofia@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'dani@example.com');
update public.profiles set display_name = case id
    when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
    when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
    when 'cccccccc-0000-4000-8000-000000000003' then 'Sofía'
    when 'dddddddd-0000-4000-8000-000000000004' then 'Beto'
  end
  where id in (
    'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002',
    'cccccccc-0000-4000-8000-000000000003', 'dddddddd-0000-4000-8000-000000000004'
  );

create function pg_temp.act_as(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated',
    'sub', case person
      when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
      when 'luis' then 'bbbbbbbb-0000-4000-8000-000000000002'
      when 'sofia' then 'cccccccc-0000-4000-8000-000000000003'
      when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
      when 'dani' then 'eeeeeeee-0000-4000-8000-000000000005'
    end)::text, true)
$$;
create function pg_temp.the_plan() returns uuid language sql security definer as $$
  select id from public.plans where name = 'Playa'
$$;
create function pg_temp.member(who text) returns uuid language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.the_plan() and display_name = who
$$;
-- The request somebody has waiting, whoever is asking.
create function pg_temp.request(who text) returns uuid language sql security definer as $$
  select request.id
  from public.join_requests as request
  join public.profiles as person on person.id = request.user_id
  where request.plan_id = pg_temp.the_plan() and person.display_name = who and request.status = 'pending'
$$;
create function pg_temp.newest_invite() returns uuid language sql security definer as $$
  -- Only one that works: several last the same, and their maker may have left the Plan.
  select id from public.plan_invites as invite
  where plan_id = pg_temp.the_plan() and private.is_usable(invite)
  order by expires_at desc, id limit 1
$$;
create temp table links (name text primary key, token text not null);
grant all on links to authenticated;
create function pg_temp.token(which text) returns text language sql security definer as $$
  select token from links where name = which
$$;

grant execute on function
  pg_temp.act_as(text), pg_temp.the_plan(), pg_temp.member(text), pg_temp.request(text),
  pg_temp.newest_invite(), pg_temp.token(text)
to authenticated;

set local role authenticated;
select pg_temp.act_as('ana');
do $$ begin perform public.create_plan('Playa', '🏖️', 'MXN'); end $$;
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position) values
  (pg_temp.the_plan(), 'bbbbbbbb-0000-4000-8000-000000000002', 'Luis', 'admin', 1),
  (pg_temp.the_plan(), 'cccccccc-0000-4000-8000-000000000003', 'Sofía', 'member', 2);
insert into public.plan_members (plan_id, display_name, position) values
  (pg_temp.the_plan(), 'Tío Juan', 3), (pg_temp.the_plan(), 'Abuela', 4);
set local role authenticated;

-- ── Making a link ───────────────────────────────────────────────────────────────────────────────
select lives_ok(
  $$ insert into links select 'week', public.create_invite(pg_temp.the_plan(), 7) $$, 'an admin makes a link'
);
select matches(pg_temp.token('week'), '^[A-Za-z0-9_-]{43}$', 'with 32 random bytes that fit in an address');
select throws_ok(
  $$ select public.create_invite(pg_temp.the_plan(), 365) $$, 'invite_duration_unknown', 'it cannot last a year'
);
select throws_ok(
  $$ select public.create_invite(pg_temp.the_plan(), null) $$, 'invite_duration_unknown', 'nor for ever'
);
select results_eq(
  $$ select created_by, expires_at = now() + interval '7 days' from public.list_invites(pg_temp.the_plan()) $$,
  $$ values ('Ana', true) $$, 'admins see which ones work, and who made them'
);
reset role;
select is_empty(
  $$ select 1 from public.plan_invites as invite
     where invite::text like '%' || pg_temp.token('week') || '%'
       or encode(token_hash, 'escape') like '%' || pg_temp.token('week') || '%' $$,
  'the database does not keep the token'
);
select is(
  (select token_hash from public.plan_invites), sha256(convert_to(pg_temp.token('week'), 'UTF8')),
  'only its SHA-256'
);
set local role authenticated;

-- ── Who may ─────────────────────────────────────────────────────────────────────────────────────
select pg_temp.act_as('sofia');
select throws_ok($$ select public.create_invite(pg_temp.the_plan(), 7) $$, 'admin_only', 'a member makes no links');
select throws_ok($$ select * from public.list_invites(pg_temp.the_plan()) $$, 'admin_only', 'nor sees them');
select throws_ok(
  $$ select public.revoke_invite(pg_temp.the_plan(), pg_temp.newest_invite()) $$, 'admin_only', 'nor revokes them'
);
select throws_ok('select * from public.plan_invites', '42501', null, 'nobody reads the table of links');
select throws_ok('select * from public.join_requests', '42501', null, 'nor the one of requests');
select pg_temp.act_as('beto');
select throws_ok($$ select public.create_invite(pg_temp.the_plan(), 7) $$, 'plan_not_found', 'a stranger makes no links');
select throws_ok($$ select * from public.list_invites(pg_temp.the_plan()) $$, 'plan_not_found', 'nor sees them');
select throws_ok(
  $$ select public.revoke_invite(pg_temp.the_plan(), pg_temp.newest_invite()) $$, 'plan_not_found', 'nor revokes them'
);

-- ── Opening a link ──────────────────────────────────────────────────────────────────────────────
select results_eq(
  $$ select * from public.open_invite(pg_temp.token('week')) $$,
  $$ values ('open', null::uuid, 'Playa', '🏖️', 'Ana') $$, 'the link tells the name of the Plan and who invites'
);
select is_empty('select * from public.plans', 'having the link opens nothing');
select pg_temp.act_as('sofia');
select results_eq(
  $$ select state, plan_id from public.open_invite(pg_temp.token('week')) $$,
  $$ values ('member', pg_temp.the_plan()) $$, 'who is already in is sent to the Plan'
);
select ok(public.request_to_join(pg_temp.token('week')), 'and asks for nothing');
select is_empty($$ select * from public.my_join_requests() $$, 'so nothing waits');

-- ── Asking ──────────────────────────────────────────────────────────────────────────────────────
select pg_temp.act_as('dani');
select throws_ok(
  $$ select public.request_to_join(pg_temp.token('week')) $$, 'profile_incomplete', 'the admin has to see a name'
);
select pg_temp.act_as('beto');
select ok(public.request_to_join(pg_temp.token('week')), 'whoever has the link asks to get in');
select ok(public.request_to_join(pg_temp.token('week')), 'asking twice');
select results_eq(
  $$ select plan_name, emoji from public.my_join_requests() $$, $$ values ('Playa', '🏖️') $$, 'is asking once'
);
select is(
  (select state from public.open_invite(pg_temp.token('week'))), 'pending', 'the link says that they are waiting'
);
select is_empty('select * from public.plans', 'while they wait they read no Plan');
select is_empty('select * from public.plan_members', 'nor who is in it');
select is_empty('select * from public.my_plans()', 'nor have it in their list');
select throws_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Beto')) $$, 'plan_not_found',
  'nor let themselves in'
);

-- ── Who sees it ─────────────────────────────────────────────────────────────────────────────────
reset role;
update public.profiles set avatar_path = 'dddddddd-0000-4000-8000-000000000004/11111111-2222-4333-8444-555555555555.jpg'
  where id = 'dddddddd-0000-4000-8000-000000000004';
insert into storage.objects (bucket_id, name) values
  ('avatars', 'dddddddd-0000-4000-8000-000000000004/11111111-2222-4333-8444-555555555555.jpg');
set local role authenticated;
select pg_temp.act_as('luis');
select results_eq(
  $$ select join_requests #- '{0,id}' #- '{0,link}' from public.my_plans() $$,
  $$ values (jsonb_build_array(jsonb_build_object(
    'name', 'Beto', 'photo', 'dddddddd-0000-4000-8000-000000000004/11111111-2222-4333-8444-555555555555.jpg',
    'was_member', false))) $$,
  'every admin sees who is waiting'
);
select is(
  (select count(*) from storage.objects where name like 'dddddddd%'), 1::bigint, 'with their photo'
);
select pg_temp.act_as('sofia');
select is((select join_requests from public.my_plans()), '[]', 'the other members do not');
select is_empty($$ select * from storage.objects where name like 'dddddddd%' $$, 'nor see the photo');
select throws_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Beto')) $$, 'admin_only', 'nor let them in'
);
select throws_ok(
  $$ select public.reject_join_request(pg_temp.the_plan(), pg_temp.request('Beto')) $$, 'admin_only', 'nor turn them away'
);

-- ── Saying no ───────────────────────────────────────────────────────────────────────────────────
select pg_temp.act_as('ana');
select lives_ok(
  $$ select public.reject_join_request(pg_temp.the_plan(), pg_temp.request('Beto')) $$, 'an admin turns them away'
);
select pg_temp.act_as('beto');
select is((select state from public.open_invite(pg_temp.token('week'))), 'rejected', 'and they are told');
select throws_ok(
  $$ select public.request_to_join(pg_temp.token('week')) $$, 'request_rejected', 'that link is of no more use to them'
);
select is_empty('select * from public.my_join_requests()', 'nothing waits');
select pg_temp.act_as('luis');
insert into links select 'month', public.create_invite(pg_temp.the_plan(), 30);
select pg_temp.act_as('beto');
select is((select state from public.open_invite(pg_temp.token('month'))), 'open', 'a new link starts over');

-- ── Changing their mind ─────────────────────────────────────────────────────────────────────────
do $$ begin perform public.request_to_join(pg_temp.token('month')); end $$;
select pg_temp.act_as('luis');
do $$ begin perform public.cancel_join_request(pg_temp.request('Beto')); end $$;
select isnt(pg_temp.request('Beto'), null, 'nobody cancels the request of somebody else');
select pg_temp.act_as('beto');
select lives_ok($$ select public.cancel_join_request(pg_temp.request('Beto')) $$, 'each one cancels their own');
select is_empty('select * from public.my_join_requests()', 'and it stops waiting');
select ok(public.request_to_join(pg_temp.token('month')), 'they can ask again');

-- ── Saying yes ──────────────────────────────────────────────────────────────────────────────────
select pg_temp.act_as('ana');
select throws_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Beto'), pg_temp.member('Sofía')) $$,
  'place_taken', 'nobody takes the place of somebody with an account'
);
select throws_ok(
  $$ select public.approve_join_request(
    pg_temp.the_plan(), pg_temp.request('Beto'), '00000000-0000-4000-8000-000000000000') $$,
  'member_not_found', 'nor one that does not exist'
);
select results_eq(
  $$ select position from public.plan_members where display_name = 'Tío Juan' $$, array[3], 'Tío Juan has a place'
);
create temp table juan as select pg_temp.member('Tío Juan') as id;
select lives_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Beto'), (select id from juan)) $$,
  'an admin says that Beto is Tío Juan'
);
select results_eq(
  $$ select id, user_id, display_name, role, status, position from public.plan_members
     where display_name in ('Tío Juan', 'Beto') $$,
  $$ select id, 'dddddddd-0000-4000-8000-000000000004'::uuid, 'Beto', 'member', 'active', 3 from juan $$,
  'and he gets that same place, with his own name'
);
select is((select count(*) from public.plan_members), 5::bigint, 'so there is nobody new');
select results_eq(
  $$ select changes from public.activity_log where action = 'member.joined' $$,
  $$ values ('{"claimed": "Tío Juan"}'::jsonb) $$, 'the history says who he was'
);
select pg_temp.act_as('beto');
select results_eq('select name from public.my_plans()', array['Playa'], 'now he sees the Plan');
select is_empty('select * from public.my_join_requests()', 'and waits for nothing');

-- ── Coming back ─────────────────────────────────────────────────────────────────────────────────
do $$ begin perform public.leave_plan(pg_temp.the_plan()); end $$;
select is_empty('select * from public.my_plans()', 'he leaves');
select ok(public.request_to_join(pg_temp.token('month')), 'and asks to come back with the same link');
select pg_temp.act_as('ana');
select is(
  (select join_requests -> 0 -> 'was_member' from public.my_plans()), 'true', 'the admin sees that he was in the Plan'
);
select throws_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Beto'), pg_temp.member('Abuela')) $$,
  'has_own_place', 'he has a place of his own'
);
create temp table beto_request as select pg_temp.request('Beto') as id;
select lives_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), (select id from beto_request)) $$, 'and gets it back'
);
select results_eq(
  $$ select id, status, position from public.plan_members where display_name = 'Beto' $$,
  $$ select id, 'active', 3 from juan $$, 'the very same one'
);
select throws_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), (select id from beto_request)) $$, 'request_not_found',
  'a second admin who was late changes nothing'
);
select throws_ok(
  $$ select public.reject_join_request(pg_temp.the_plan(), (select id from beto_request)) $$, 'request_not_found',
  'not even to say no'
);

-- ── Somebody new, up to 50 ──────────────────────────────────────────────────────────────────────
reset role;
update public.profiles set display_name = 'Dani' where id = 'eeeeeeee-0000-4000-8000-000000000005';
insert into public.plan_members (plan_id, display_name, position)
  select pg_temp.the_plan(), 'Persona ' || n, n from generate_series(5, 49) n;
set local role authenticated;
select pg_temp.act_as('dani');
do $$ begin perform public.request_to_join(pg_temp.token('month')); end $$;
select pg_temp.act_as('ana');
select throws_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Dani')) $$, 'plan_full', 'nobody is the 51st'
);
do $$ begin perform public.remove_member(pg_temp.the_plan(), pg_temp.member('Persona 49')); end $$;
select lives_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Dani')) $$, 'with room, somebody new gets in'
);
select results_eq(
  $$ select role, position from public.plan_members where display_name = 'Dani' $$,
  $$ values ('member', 50) $$, 'at the end of the list'
);

-- ── Links that do not work ──────────────────────────────────────────────────────────────────────
select is_empty($$ select * from public.open_invite('nope') $$, 'a made-up link opens nothing');
select is_empty('select * from public.open_invite(null)', 'nor an empty one');
select ok(not public.request_to_join('nope'), 'nor asks for anything');
select lives_ok(
  $$ select public.revoke_invite(pg_temp.the_plan(), pg_temp.newest_invite()) $$, 'an admin revokes the link of another'
);
select is_empty($$ select * from public.open_invite(pg_temp.token('month')) $$, 'a revoked one looks the same');
reset role;
update public.plan_invites set expires_at = now() where revoked_at is null;
set local role authenticated;
select is_empty($$ select * from public.open_invite(pg_temp.token('week')) $$, 'and so does one that expired');
select is_empty('select * from public.list_invites(pg_temp.the_plan())', 'admins do not see them either');

select pg_temp.act_as('luis');
insert into links select 'luis', public.create_invite(pg_temp.the_plan(), 1);
select pg_temp.act_as('ana');
do $$ begin perform public.archive_plan(pg_temp.the_plan()); end $$;
select is_empty($$ select * from public.open_invite(pg_temp.token('luis')) $$, 'nor do those of an archived Plan');
select throws_ok($$ select public.create_invite(pg_temp.the_plan(), 1) $$, 'plan_archived', 'which takes no new ones');
do $$ begin
  perform public.reopen_plan(pg_temp.the_plan());
  perform public.remove_member(pg_temp.the_plan(), pg_temp.member('Luis'));
end $$;
select is_empty($$ select * from public.open_invite(pg_temp.token('luis')) $$, 'nor those of somebody who is out');

-- ── Telling them apart, and how many people come in ────────────────────────────────────────────
insert into links select 'two', public.create_invite(pg_temp.the_plan(), 7, 'La playa', 2);
select results_eq(
  $$ select name, ending = right(pg_temp.token('two'), 6), creator_id = pg_temp.member('Ana'), created_by,
       created_at = now(), people, max_people
     from public.list_invites(pg_temp.the_plan()) $$,
  $$ values ('La playa', true, true, 'Ana', true, 0, 2) $$, 'a link has a name, its ending and a limit'
);
select throws_ok(
  $$ select public.create_invite(pg_temp.the_plan(), 7, null, 0) $$, 'invite_limit_out_of_range', 'at least for one'
);
select throws_ok(
  $$ select public.create_invite(pg_temp.the_plan(), 7, null, 51) $$, 'invite_limit_out_of_range',
  'and for as many as fit in a Plan'
);
select throws_ok(
  $$ select public.create_invite(pg_temp.the_plan(), 7, '  La playa') $$, '23514', null, 'its name is a clean one'
);
reset role;
-- Beto and Dani were in and left; Nora and Omar are new.
update public.plan_members set status = 'left'
  where plan_id = pg_temp.the_plan() and display_name in ('Beto', 'Dani', 'Tío Juan') and user_id is not null;
insert into auth.users (id, email) values
  ('ffffffff-0000-4000-8000-000000000006', 'nora@example.com'),
  ('ffffffff-0000-4000-8000-000000000007', 'omar@example.com');
update public.profiles set display_name = 'Nora' where id = 'ffffffff-0000-4000-8000-000000000006';
update public.profiles set display_name = 'Omar' where id = 'ffffffff-0000-4000-8000-000000000007';
create function pg_temp.act_as_new(place text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', 'ffffffff-0000-4000-8000-00000000000' || place)::text, true)
$$;
grant execute on function pg_temp.act_as_new(text) to authenticated;
set local role authenticated;
select pg_temp.act_as_new('6');
select ok(public.request_to_join(pg_temp.token('two')), 'Nora asks to come in');
select pg_temp.act_as('luis');
select ok(public.request_to_join(pg_temp.token('two')), 'and so does Luis, who is out');
select pg_temp.act_as('ana');
do $$ begin
  perform public.reject_join_request(pg_temp.the_plan(), pg_temp.request('Luis'));
end $$;
select is(
  (select people from public.list_invites(pg_temp.the_plan())), 0, 'asking or being turned away does not use it up'
);
do $$ begin perform public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Nora')); end $$;
select is((select people from public.list_invites(pg_temp.the_plan())), 1, 'coming in does');

select pg_temp.act_as('beto');
select ok(public.request_to_join(pg_temp.token('two')), 'Beto asks while there is room');
select pg_temp.act_as_new('7');
select ok(public.request_to_join(pg_temp.token('two')), 'and so does Omar');
select pg_temp.act_as('ana');
do $$ begin perform public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Beto')); end $$;
select is_empty('select * from public.list_invites(pg_temp.the_plan())', 'a full link is not on the list');
select results_eq(
  $$ select request ->> 'name', request -> 'link' ->> 'name', request -> 'link' ->> 'ending' = right(pg_temp.token('two'), 6),
       (request -> 'link' ->> 'max_people')::integer, (request -> 'link' ->> 'is_full')::boolean
     from public.my_plans(pg_temp.the_plan()), jsonb_array_elements(join_requests) as request $$,
  $$ values ('Omar', 'La playa', true, 2, true) $$, 'an admin sees which link somebody used, and that it is full'
);
select pg_temp.act_as('dani');
select is_empty($$ select * from public.open_invite(pg_temp.token('two')) $$, 'it opens nothing for somebody new');
select ok(not public.request_to_join(pg_temp.token('two')), 'who cannot ask with it either');
select pg_temp.act_as_new('6');
select results_eq(
  $$ select state, plan_id from public.open_invite(pg_temp.token('two')) $$,
  $$ values ('member', pg_temp.the_plan()) $$, 'whoever it let in still finds the Plan with it'
);
select pg_temp.act_as_new('7');
select is(
  (select state from public.open_invite(pg_temp.token('two'))), 'pending', 'and whoever waits, their request'
);
select pg_temp.act_as('luis');
select is(
  (select state from public.open_invite(pg_temp.token('two'))), 'rejected', 'and whoever was turned away, the answer'
);
select pg_temp.act_as('ana');
select lives_ok(
  $$ select public.approve_join_request(pg_temp.the_plan(), pg_temp.request('Omar')) $$,
  'an admin can still let in whoever asked before'
);
select results_eq(
  $$ select changes from public.activity_log where action = 'invite.created' and changes ? 'name' $$,
  $$ values ('{"days": 7, "name": "La playa", "max_people": 2}'::jsonb) $$, 'the history names the link'
);
reset role;
delete from auth.users where email in ('nora@example.com', 'omar@example.com');
update public.plan_members set status = 'left'
  where plan_id = pg_temp.the_plan() and display_name = 'Beto' and user_id is not null;
update public.plan_invites set revoked_at = now() where name = 'La playa';
delete from private.invite_misses;
set local role authenticated;

-- ── Limits ──────────────────────────────────────────────────────────────────────────────────────
select lives_ok(
  $$ select public.create_invite(pg_temp.the_plan(), 1) from generate_series(1, 10) $$, 'a Plan has ten links at once'
);
select throws_ok($$ select public.create_invite(pg_temp.the_plan(), 1) $$, 'too_many_invites', 'and not eleven');
select pg_temp.act_as('luis');
select is_empty(
  $$ select invite.* from generate_series(1, 20) n cross join lateral public.open_invite('wrong ' || n) as invite $$,
  'twenty wrong links in an hour'
);
select throws_ok($$ select * from public.open_invite('one more') $$, 'too_many_attempts', 'are enough');
select pg_temp.act_as('sofia');
select is_empty(
  $$ select invite.* from generate_series(1, 30) n cross join lateral public.open_invite('expired') as invite $$,
  'the same one over and over counts once'
);
select pg_temp.act_as('luis');
reset role;
update private.invite_misses set missed_at = now() - interval '61 minutes';
set local role authenticated;
select lives_ok($$ select * from public.open_invite('later') $$, 'an hour later they try again');

select pg_temp.act_as('ana');
select results_eq(
  $$ select action, count(*) from public.activity_log where entity_type <> 'plan' and action not like 'member.%'
     group by action order by action $$,
  $$ values ('invite.created', 14::bigint), ('invite.revoked', 1) $$, 'the history tells which links were made'
);
select is_empty(
  $$ select 1 from public.activity_log where action like '%reject%' or action like 'request.%' $$,
  'but not who was turned away'
);
reset role;
insert into auth.users (id, email)
  select gen_random_uuid(), 'crowd-' || n || '@example.com' from generate_series(1, 50) n;
insert into public.join_requests (plan_id, user_id, invite_id)
  select pg_temp.the_plan(), id, pg_temp.newest_invite() from auth.users where email like 'crowd-%';
update public.plan_members set status = 'left' where display_name = 'Dani';
insert into links values ('crowded', 'crowded');
update public.plan_invites set token_hash = sha256('crowded') where id = pg_temp.newest_invite();
set local role authenticated;
select pg_temp.act_as('dani');
select throws_ok($$ select public.request_to_join('crowded') $$, 'too_many_requests', 'no more than 50 wait at once');

-- ── Deleting an account ─────────────────────────────────────────────────────────────────────────
reset role;
delete from auth.users where email in ('beto@example.com', 'luis@example.com');
select is_empty(
  $$ select 1 from public.join_requests where user_id = 'dddddddd-0000-4000-8000-000000000004'
     union all select 1 from private.invite_misses where user_id = 'bbbbbbbb-0000-4000-8000-000000000002' $$,
  'a deleted account leaves no requests or attempts'
);

select * from finish();
rollback;
