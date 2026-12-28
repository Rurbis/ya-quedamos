begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;
delete from public.notifications;
delete from public.friendships;
delete from public.friend_requests;

-- Ana is the admin of "Playa" and Luis is in it. Beto is a friend of Ana. Sofía shares another Plan with
-- her. Dani is a stranger.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'sofia@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'dani@example.com');
update public.profiles
  set display_name = case id
      when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
      when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
      when 'cccccccc-0000-4000-8000-000000000003' then 'Sofía'
      when 'dddddddd-0000-4000-8000-000000000004' then 'Beto'
      when 'eeeeeeee-0000-4000-8000-000000000005' then 'Dani'
    end,
    avatar_path = id::text || '/' || id::text || '.jpg'
  where id::text like '%-0000-4000-8000-00000000000_' and id::text ~ '^([a-e])\1{7}-';

create function pg_temp.person(who text) returns uuid language sql immutable as $$
  select (case who
    when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
    when 'luis' then 'bbbbbbbb-0000-4000-8000-000000000002'
    when 'sofia' then 'cccccccc-0000-4000-8000-000000000003'
    when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
    when 'dani' then 'eeeeeeee-0000-4000-8000-000000000005'
  end)::uuid
$$;
create function pg_temp.photo(who text) returns text language sql immutable as $$
  select pg_temp.person(who) || '/' || pg_temp.person(who) || '.jpg'
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', pg_temp.person(who))::text, true)
$$;
create function pg_temp.plan() returns uuid language sql security definer as $$
  select id from public.plans where name = 'Playa'
$$;
create function pg_temp.member(who text) returns uuid language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.plan() and display_name = who
$$;
create function pg_temp.invite(who text) returns uuid language sql security definer as $$
  select id from public.plan_member_invites
  where plan_id = pg_temp.plan() and person_id = pg_temp.person(who)
  order by status = 'pending' desc, created_at desc limit 1
$$;
create function pg_temp.request() returns uuid language sql security definer as $$
  select id from public.join_requests where plan_id = pg_temp.plan() and status = 'pending'
$$;
create function pg_temp.status(who text) returns text language sql security definer as $$
  select status from public.plan_member_invites where id = pg_temp.invite(who)
$$;
create function pg_temp.notices(who text) returns text language sql security definer as $$
  select coalesce(string_agg(kind || ' ' || coalesce(facts ->> 'actor', '-'), ', ' order by id), 'none')
  from public.notifications where user_id = pg_temp.person(who)
$$;
create function pg_temp.last_entry() returns text language sql security definer as $$
  select action || ' ' || changes::text from public.activity_log
  where plan_id = pg_temp.plan() order by id desc limit 1
$$;
create function pg_temp.call(what text) returns text language sql immutable as $$
  select case what
    when 'invite' then 'select public.invite_person(pg_temp.plan(), pg_temp.person(%L))'
    when 'invite as' then
      'select public.invite_person(pg_temp.plan(), pg_temp.person(%L), pg_temp.member(%L))'
    when 'answer' then 'select public.answer_plan_invite(pg_temp.invite(%L), %L)'
  end
$$;

create temp table faces as select id, display_name, avatar_path from public.profiles
  where avatar_path is not null and id in (
    select pg_temp.person(who) from unnest(array['ana', 'luis', 'sofia', 'beto', 'dani']) as who
  );
grant select on faces to authenticated;
insert into storage.objects (bucket_id, name, owner_id)
  select 'avatars', avatar_path, id::text from faces;
-- The photos of others that whoever asks can open, with the rules of the storage.
create function pg_temp.photos() returns text language sql as $$
  select coalesce(string_agg(person.display_name, ', ' order by person.display_name), 'none')
  from storage.objects as object
  join pg_temp.faces as person on person.avatar_path = object.name
  where object.bucket_id = 'avatars' and person.id <> auth.uid()
$$;

create temporary table told (person text);
create function pg_temp.heard() returns text language sql security definer as $$
  with gone as (delete from told returning person)
  select coalesce(string_agg(distinct person, ', ' order by person), 'nobody') from gone
$$;
create or replace function private.tell(people uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into pg_temp.told
    select profile.display_name
    from unnest(people) as person
    join public.profiles as profile on profile.id = person;
end;
$$;

do $$
declare
  helper regprocedure;
begin
  for helper in select oid from pg_proc where pronamespace = pg_my_temp_schema() loop
    execute format('grant execute on function %s to authenticated', helper);
  end loop;
end $$;

select pg_temp.act_as('ana');
select public.create_plan('Playa', '🏖️', 'MXN');
select public.create_plan('Depa', '🏠', 'MXN');
insert into public.plan_members (plan_id, user_id, display_name, avatar_path, position) values
  (pg_temp.plan(), pg_temp.person('luis'), 'Luis', null, 1),
  ((select id from public.plans where name = 'Depa'), pg_temp.person('sofia'), 'Sofía', null, 1);
insert into public.plan_members (plan_id, display_name, position) values
  (pg_temp.plan(), 'Betito', 2), (pg_temp.plan(), 'Abuela', 3);
insert into public.friendships (person_a, person_b) values (pg_temp.person('ana'), pg_temp.person('beto'));
delete from public.notifications;
select pg_temp.heard();

-- ── Who may ─────────────────────────────────────────────────────────────────────────────────────

select ok(
  not has_table_privilege('authenticated', 'public.plan_member_invites', 'select, insert, update, delete')
    and not has_table_privilege('anon', 'public.plan_member_invites', 'select, insert, update, delete'),
  'nobody touches the table by hand'
);
select is(
  (
    select coalesce(string_agg(function.proname, ', '), 'none')
    from pg_proc as function
    where function.pronamespace = 'public'::regnamespace
      and function.proname in (
        'people_to_invite', 'invite_person', 'cancel_person_invite', 'my_plan_invites',
        'answer_plan_invite'
      )
      and has_function_privilege('anon', function.oid, 'execute')
  ),
  'none', 'without signing in there is nothing to call'
);
select ok(
  not has_function_privilege('authenticated', 'private.seat(uuid, uuid, uuid)', 'execute'),
  'nobody takes a place on their own'
);

set local role authenticated;
select results_eq(
  $$ select name, is_friend, was_member, state from public.people_to_invite(pg_temp.plan()) $$,
  $$ values ('Beto', true, false, 'free'), ('Sofía', false, false, 'free') $$,
  'friends first, then who shares another Plan, and not who is in already'
);
select throws_ok(
  format(pg_temp.call('invite'), 'dani'), 'person_not_reachable', 'a stranger cannot be invited'
);
select throws_ok(
  $$ select public.invite_person(pg_temp.plan(), '99999999-0000-4000-8000-000000000009') $$,
  'person_not_reachable', 'with the same answer as for an account that does not exist'
);
select throws_ok(
  format(pg_temp.call('invite'), 'ana'), 'person_not_reachable', 'nor oneself'
);
select throws_ok(
  format(pg_temp.call('invite'), 'luis'), 'already_member', 'nor somebody who is in'
);
select pg_temp.act_as('luis');
select throws_ok(
  format(pg_temp.call('invite'), 'ana'), 'admin_only', 'a member who is not an admin invites nobody'
);
select throws_ok(
  $$ select public.people_to_invite(pg_temp.plan()) $$, 'admin_only', 'nor sees the list'
);
select pg_temp.act_as('dani');
select throws_ok(
  format(pg_temp.call('invite'), 'beto'), 'plan_not_found', 'for a stranger there is no Plan'
);

-- ── Inviting ────────────────────────────────────────────────────────────────────────────────────

select pg_temp.act_as('ana');
select lives_ok(format(pg_temp.call('invite'), 'beto'), 'Ana invites Beto');
select is(
  public.invite_person(pg_temp.plan(), pg_temp.person('beto')), pg_temp.invite('beto'),
  'inviting twice is the same invitation'
);
select results_eq(
  $$ select name, state, invite_id = pg_temp.invite('beto')
     from public.people_to_invite(pg_temp.plan()) where is_friend $$,
  $$ values ('Beto', 'invited', true) $$, 'the list says so'
);
reset role;
select is(pg_temp.last_entry(), 'person.invited {"name": "Beto"}', 'it is written in the activity');
select is(pg_temp.notices('beto'), 'plan_invite Ana', 'Beto gets one notice');
select is(pg_temp.heard(), 'Ana, Beto, Luis', 'and everybody''s screen changes');
select is((select count(*)::integer from public.plan_members where user_id = pg_temp.person('beto')), 0,
  'he is not in yet');
set local role authenticated;

select pg_temp.act_as('beto');
select results_eq(
  $$ select plan_name, emoji, invited_by, claims, was_member from public.my_plan_invites() $$,
  $$ values ('Playa', '🏖️', 'Ana', null::text, false) $$, 'Beto sees who invites him, and where'
);
select is(
  (select count(*)::integer from public.plans), 0, 'and nothing else of the Plan until he says yes'
);
select pg_temp.act_as('dani');
select is((select count(*)::integer from public.my_plan_invites()), 0, 'nobody else sees it');
select throws_ok(
  format(pg_temp.call('answer'), 'beto', true), 'person_invite_not_found', 'or can use it'
);
select throws_ok(
  $$ select public.cancel_person_invite(pg_temp.plan(), pg_temp.invite('beto')) $$, 'plan_not_found',
  'or cancel it'
);

select pg_temp.act_as('beto');
select is(
  public.answer_plan_invite(pg_temp.invite('beto'), true), pg_temp.plan(), 'he accepts and gets in'
);
select is((select count(*)::integer from public.plans), 1, 'now he sees the Plan');
select is((select count(*)::integer from public.my_plan_invites()), 0, 'and the invitation is over');
select throws_ok(
  format(pg_temp.call('answer'), 'beto', true), 'person_invite_not_found', 'it works only once'
);
reset role;
select results_eq(
  $$ select role, status, avatar_path from public.plan_members where id = pg_temp.member('Beto') $$,
  $$ values ('member', 'active', pg_temp.photo('beto')) $$,
  'as a member like any other, with his photo'
);
select is(
  pg_temp.last_entry(), 'member.joined {"invited_by": "Ana"}', 'the activity says who invited him'
);
select is(pg_temp.notices('beto'), 'none', 'his notice is gone');
select is(pg_temp.notices('ana'), 'invite_accepted Beto', 'and Ana gets hers');

-- ── Saying no ───────────────────────────────────────────────────────────────────────────────────

delete from public.notifications;
set local role authenticated;
select pg_temp.act_as('ana');
select public.invite_person(pg_temp.plan(), pg_temp.person('sofia'));
select pg_temp.act_as('sofia');
reset role;
select pg_temp.heard();
set local role authenticated;
select is(public.answer_plan_invite(pg_temp.invite('sofia'), false), null, 'Sofía says no');
reset role;
select is(pg_temp.heard(), 'Ana, Sofía', 'only the admins'' screens change');
select is(pg_temp.notices('ana') || ' ' || pg_temp.notices('sofia'), 'none none', 'without notices');
select matches(pg_temp.last_entry(), '^person.invited', 'and without a word in the activity');
set local role authenticated;
select pg_temp.act_as('ana');
select is(
  (select state from public.people_to_invite(pg_temp.plan()) where name = 'Sofía'), 'declined',
  'the admin sees it where one invites'
);
select throws_ok(
  format(pg_temp.call('invite'), 'sofia'), 'declined_recently', 'and cannot insist right away'
);
reset role;
update public.plan_member_invites set decided_at = now() - interval '8 days' where status = 'declined';
set local role authenticated;
select lives_ok(format(pg_temp.call('invite'), 'sofia'), 'a week later she can');

-- ── Cancelling ──────────────────────────────────────────────────────────────────────────────────

select lives_ok(
  $$ select public.cancel_person_invite(pg_temp.plan(), pg_temp.invite('sofia')) $$, 'Ana cancels it'
);
select throws_ok(
  $$ select public.cancel_person_invite(pg_temp.plan(), pg_temp.invite('sofia')) $$,
  'person_invite_not_found', 'only once'
);
reset role;
select is(pg_temp.notices('sofia'), 'none', 'the notice goes with it');
select is(pg_temp.last_entry(), 'person.uninvited {"name": "Sofía"}', 'and it is written down');
set local role authenticated;
select pg_temp.act_as('sofia');
select throws_ok(
  format(pg_temp.call('answer'), 'sofia', true), 'person_invite_not_found', 'it cannot be used anymore'
);
select pg_temp.act_as('ana');
select public.invite_person(pg_temp.plan(), pg_temp.person('sofia'));
select public.cancel_person_invite(pg_temp.plan(), pg_temp.invite('sofia'));
select throws_ok(
  format(pg_temp.call('invite'), 'sofia'), 'invited_too_often', 'three invitations a day are enough'
);

-- ── Taking the place of somebody without an account ─────────────────────────────────────────────

reset role;
delete from public.plan_member_invites;
delete from public.notifications;
set local role authenticated;
select throws_ok(
  format(pg_temp.call('invite as'), 'sofia', 'Luis'), 'place_taken', 'not that of somebody with an account'
);
select throws_ok(
  $$ select public.invite_person(pg_temp.plan(), pg_temp.person('sofia'), gen_random_uuid()) $$,
  'member_not_found', 'nor one that does not exist'
);
select lives_ok(format(pg_temp.call('invite as'), 'sofia', 'Abuela'), 'Sofía is the one added as Abuela');
reset role;
select is(
  pg_temp.last_entry(), 'person.invited {"name": "Sofía", "claimed": "Abuela"}', 'the activity says it'
);
insert into public.friendships (person_a, person_b)
  values (pg_temp.person('ana'), pg_temp.person('dani'));
set local role authenticated;
select throws_ok(
  format(pg_temp.call('invite as'), 'dani', 'Abuela'), 'place_promised',
  'a place is not promised to two people'
);
select pg_temp.act_as('sofia');
select is((select claims from public.my_plan_invites()), 'Abuela', 'she knows before accepting');
create temp table places as select pg_temp.member('Abuela') as id;
select public.answer_plan_invite(pg_temp.invite('sofia'), true);
reset role;
select results_eq(
  $$ select display_name, user_id from public.plan_members where id = (select id from places) $$,
  $$ values ('Sofía', pg_temp.person('sofia')) $$, 'it is the same member, now with her account'
);
select is(
  (select count(*)::integer from public.plan_members where plan_id = pg_temp.plan()), 5,
  'and there is no other'
);
select is(
  pg_temp.last_entry(), 'member.joined {"claimed": "Abuela", "invited_by": "Ana"}', 'the activity tells both'
);

-- If somebody else got that place meanwhile, there is one of their own for them.
set local role authenticated;
select pg_temp.act_as('ana');
select public.invite_person(pg_temp.plan(), pg_temp.person('dani'), pg_temp.member('Betito'));
reset role;
update public.plan_members set status = 'removed' where id = pg_temp.member('Betito');
set local role authenticated;
select pg_temp.act_as('dani');
select is((select claims from public.my_plan_invites()), null, 'the invitation stops saying it');
select lives_ok(format(pg_temp.call('answer'), 'dani', true), 'and still works');
reset role;
select is(
  (select user_id from public.plan_members where id = pg_temp.member('Dani')), pg_temp.person('dani'),
  'with a new place'
);

-- ── Coming back, and having asked ───────────────────────────────────────────────────────────────

create temp table before as select pg_temp.member('Dani') as id;
update public.plan_members set status = 'left' where id = pg_temp.member('Dani');
set local role authenticated;
select pg_temp.act_as('ana');
select is(
  (select was_member from public.people_to_invite(pg_temp.plan()) where name = 'Dani'), true,
  'who was in the Plan is known'
);
select throws_ok(
  format(pg_temp.call('invite as'), 'dani', 'Luis'), 'has_own_place', 'and has a place already'
);
select public.invite_person(pg_temp.plan(), pg_temp.person('dani'));
select pg_temp.act_as('dani');
select is((select was_member from public.my_plan_invites()), true, 'the invitation says it');
select public.answer_plan_invite(pg_temp.invite('dani'), true);
reset role;
select is(
  (select status from public.plan_members where id = (select id from before)), 'active',
  'Dani gets the same place back'
);

update public.plan_members set status = 'left' where id = pg_temp.member('Dani');
set local role authenticated;
select pg_temp.act_as('ana');
select set_config('test.token', public.create_invite(pg_temp.plan(), 7), true);
select pg_temp.act_as('dani');
select public.request_to_join(current_setting('test.token'));
select pg_temp.act_as('ana');
select is(
  (select state from public.people_to_invite(pg_temp.plan()) where name = 'Dani'), 'asked',
  'somebody who asked with a link is waiting for an answer'
);
select throws_ok(format(pg_temp.call('invite'), 'dani'), 'has_asked', 'not for an invitation');

-- The other way around: invited first, asks with a link and an admin lets them in.
select pg_temp.act_as('dani');
reset role;
update public.join_requests set status = 'cancelled' where status = 'pending';
set local role authenticated;
select pg_temp.act_as('ana');
select public.invite_person(pg_temp.plan(), pg_temp.person('dani'));
select pg_temp.act_as('dani');
select public.request_to_join(current_setting('test.token'));
select pg_temp.act_as('ana');
select public.approve_join_request(pg_temp.plan(), pg_temp.request());
reset role;
select is(pg_temp.status('dani'), 'accepted', 'coming in with a link settles the invitation');
select is(pg_temp.notices('dani'), 'join_accepted Ana', 'and its notice');

-- ── When it stops working ───────────────────────────────────────────────────────────────────────

update public.plan_members set status = 'left' where id = pg_temp.member('Sofía');
delete from public.plan_member_invites;
set local role authenticated;
select pg_temp.act_as('ana');
select public.invite_person(pg_temp.plan(), pg_temp.person('sofia'));
reset role;
update public.plan_member_invites set expires_at = now() - interval '1 minute';
set local role authenticated;
select pg_temp.act_as('sofia');
select is((select count(*)::integer from public.my_plan_invites()), 0, 'after 30 days it is over');
select throws_ok(
  format(pg_temp.call('answer'), 'sofia', true), 'person_invite_not_found', 'and does not work'
);
select pg_temp.act_as('ana');
select is(
  (select state from public.people_to_invite(pg_temp.plan()) where name = 'Sofía'), 'free',
  'she can be invited again'
);
select lives_ok(format(pg_temp.call('invite'), 'sofia'), 'with a new one');

reset role;
update public.plans set status = 'archived' where id = pg_temp.plan();
set local role authenticated;
select pg_temp.act_as('sofia');
select is((select count(*)::integer from public.my_plan_invites()), 0, 'not while the Plan is archived');
select throws_ok(
  format(pg_temp.call('answer'), 'sofia', true), 'person_invite_not_found', 'nor does it let her in'
);
reset role;
update public.plans set status = 'active' where id = pg_temp.plan();
update public.plan_members set role = 'admin' where id = pg_temp.member('Luis');
update public.plan_members set role = 'member', status = 'left' where id = pg_temp.member('Ana');
set local role authenticated;
select is((select count(*)::integer from public.my_plan_invites()), 0, 'nor once its admin left');
reset role;
update public.plan_members set role = 'admin', status = 'active' where id = pg_temp.member('Ana');

-- ── Full, and limits ────────────────────────────────────────────────────────────────────────────

update public.plan_members set status = 'left' where id = pg_temp.member('Dani');
insert into public.plan_members (plan_id, display_name, position)
  select pg_temp.plan(), 'Persona ' || number, 100 + number
  from generate_series(
    1, 50 - (select count(*)::integer from public.plan_members
             where plan_id = pg_temp.plan() and status = 'active')
  ) as number;
set local role authenticated;
select pg_temp.act_as('sofia');
select throws_ok(format(pg_temp.call('answer'), 'sofia', true), 'plan_full', 'a full Plan takes nobody else');
select is(pg_temp.status('sofia'), 'pending', 'the invitation waits for a place');
select pg_temp.act_as('ana');
select throws_ok(format(pg_temp.call('invite'), 'dani'), 'plan_full', 'and nobody else is invited');
reset role;
delete from public.plan_members where display_name like 'Persona %';
insert into auth.users (id, email)
  select ('10000000-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid, number || '@example.com'
  from generate_series(1, 50) as number;
insert into public.plan_member_invites (plan_id, person_id, created_by_member_id)
  select pg_temp.plan(), ('10000000-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid,
    pg_temp.member('Ana')
  from generate_series(1, 49) as number;
set local role authenticated;
select throws_ok(
  format(pg_temp.call('invite'), 'dani'), 'too_many_person_invites', 'fifty wait at the same time, at most'
);
reset role;
delete from public.plan_member_invites where person_id <> pg_temp.person('sofia');

-- ── Blocking ────────────────────────────────────────────────────────────────────────────────────

delete from public.notifications;
select pg_temp.heard();
set local role authenticated;
select pg_temp.act_as('dani');
select public.block_person(pg_temp.person('ana'));
reset role;
insert into public.friendships (person_a, person_b)
  values (pg_temp.person('ana'), pg_temp.person('dani')) on conflict do nothing;
select pg_temp.heard();
set local role authenticated;
select pg_temp.act_as('ana');
select lives_ok(format(pg_temp.call('invite'), 'dani'), 'to Ana, inviting Dani looks the same as always');
select is(
  (select state from public.people_to_invite(pg_temp.plan()) where name = 'Dani'), 'invited',
  'also in the list'
);
select pg_temp.act_as('dani');
select is((select count(*)::integer from public.my_plan_invites()), 0, 'but it does not reach Dani');
select throws_ok(
  format(pg_temp.call('answer'), 'dani', true), 'person_invite_not_found', 'not even by hand'
);
reset role;
select is(pg_temp.notices('dani'), 'none', 'nor is there a notice');
select is(pg_temp.heard(), 'Ana, Beto, Luis', 'or a signal');

set local role authenticated;
select pg_temp.act_as('ana');
select public.block_person(pg_temp.person('sofia'));
select is(pg_temp.status('sofia'), 'cancelled', 'blocking somebody takes the invitation back');
select is(
  (select count(*)::integer from public.people_to_invite(pg_temp.plan()) where name = 'Sofía'), 0,
  'and they leave the list'
);
select throws_ok(
  format(pg_temp.call('invite'), 'sofia'), 'person_not_reachable', 'until they are unblocked'
);

-- ── Seeing who invites ──────────────────────────────────────────────────────────────────────────

reset role;
delete from public.user_blocks;
delete from public.friendships;
delete from public.plan_member_invites;
insert into public.friendships (person_a, person_b)
  values (pg_temp.person('ana'), pg_temp.person('dani'));
set local role authenticated;
select pg_temp.act_as('ana');
select public.invite_person(pg_temp.plan(), pg_temp.person('dani'));
select public.remove_friend(pg_temp.person('dani'));
select pg_temp.act_as('dani');
select is(
  (select name from public.person_profile(pg_temp.person('ana'))), 'Ana',
  'whoever is invited can look at who invites them'
);
select is(pg_temp.photos(), 'Ana', 'with their photo');
select public.answer_plan_invite(pg_temp.invite('dani'), false);
select is(
  (select count(*)::integer from public.person_profile(pg_temp.person('ana'))), 0,
  'and once it is answered, no more'
);

-- ── What is forgotten ───────────────────────────────────────────────────────────────────────────

reset role;
delete from public.plan_member_invites;
insert into public.friendships (person_a, person_b)
  values (pg_temp.person('ana'), pg_temp.person('dani'));
set local role authenticated;
select pg_temp.act_as('ana');
select public.invite_person(pg_temp.plan(), pg_temp.person('dani'));
reset role;
delete from auth.users where id = pg_temp.person('dani');
select is(
  (select count(*)::integer from public.plan_member_invites), 0, 'an account that is deleted leaves none'
);
select lives_ok($$ delete from public.plans where name = 'Playa' $$, 'and neither does a Plan');

select * from finish();
rollback;
