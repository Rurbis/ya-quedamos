begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;
delete from public.notifications;
delete from public.friendships;
delete from public.friend_requests;

-- Ana and Luis share a Plan. Beto and Dani share none with anybody. Eva has not chosen her name yet.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'dani@example.com'),
  ('ffffffff-0000-4000-8000-000000000006', 'eva@example.com');
update public.profiles
  set display_name = case id
      when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
      when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
      when 'dddddddd-0000-4000-8000-000000000004' then 'Beto'
      when 'eeeeeeee-0000-4000-8000-000000000005' then 'Dani'
    end,
    avatar_path = id::text || '/' || id::text || '.jpg'
  where id in (
    'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002',
    'dddddddd-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000005'
  );

create function pg_temp.person(who text) returns uuid language sql immutable as $$
  select (case who
    when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
    when 'luis' then 'bbbbbbbb-0000-4000-8000-000000000002'
    when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
    when 'dani' then 'eeeeeeee-0000-4000-8000-000000000005'
    when 'eva' then 'ffffffff-0000-4000-8000-000000000006'
  end)::uuid
$$;
create function pg_temp.photo(who text) returns text language sql immutable as $$
  select pg_temp.person(who) || '/' || pg_temp.person(who) || '.jpg'
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', pg_temp.person(who))::text, true)
$$;
-- The newest request between two people, whatever became of it.
create function pg_temp.request(sender text, receiver text) returns uuid
language sql security definer as $$
  select id from public.friend_requests
  where from_id = pg_temp.person(sender) and to_id = pg_temp.person(receiver)
  order by status in ('pending', 'ignored') desc, created_at desc limit 1
$$;
create function pg_temp.status(sender text, receiver text) returns text
language sql security definer as $$
  select status from public.friend_requests where id = pg_temp.request(sender, receiver)
$$;
create function pg_temp.code(who text) returns text language sql security definer as $$
  select code from public.friend_settings where person_id = pg_temp.person(who)
$$;
create function pg_temp.notices(who text) returns text language sql security definer as $$
  select coalesce(string_agg(kind || ' ' || coalesce(facts ->> 'actor', '-'), ', ' order by id), 'none')
  from public.notifications where user_id = pg_temp.person(who)
$$;
create function pg_temp.are_friends(one text, other text) returns boolean
language sql security definer as $$
  select private.are_friends(pg_temp.person(one), pg_temp.person(other))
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

-- What the screens hear, as in live_changes.test.sql.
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

-- ── Nobody touches the tables ───────────────────────────────────────────────────────────────────

select is(
  (
    select count(*)::integer
    from unnest(array['friendships', 'friend_requests', 'friend_settings', 'user_blocks']) as name
    cross join unnest(array['anon', 'authenticated']) as who
    where has_table_privilege(who, 'public.' || name, 'select, insert, update, delete')
  ),
  0, 'nobody reads or writes the tables of friends by hand'
);
select is(
  (
    select count(*)::integer
    from pg_class
    where relnamespace = 'public'::regnamespace and relrowsecurity
      and relname in ('friendships', 'friend_requests', 'friend_settings', 'user_blocks')
  ),
  4, 'and they have row level security, besides'
);
select is(
  (
    select coalesce(string_agg(function.proname, ', '), 'none')
    from pg_proc as function
    where function.pronamespace = 'public'::regnamespace
      and function.proname in (
        'my_friends', 'my_friend_requests', 'ask_to_be_friends', 'answer_friend_request',
        'cancel_friend_request', 'remove_friend', 'my_friend_settings', 'renew_friend_code',
        'set_takes_requests', 'open_friend_code', 'ask_by_friend_code', 'my_blocks',
        'unblock_person', 'person_profile', 'block_person'
      )
      and has_function_privilege('anon', function.oid, 'execute')
  ),
  'none', 'without signing in there is nothing to call'
);
select ok(
  not has_function_privilege('authenticated', 'private.accept_friend(public.friend_requests)', 'execute')
    and not has_function_privilege('authenticated', 'private.ask_friend(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.owner_of_code(text)', 'execute'),
  'nor are the inner functions within reach'
);

select pg_temp.act_as('ana');
select public.create_plan('Depa', '🏠', 'MXN');
insert into public.plan_members (plan_id, user_id, display_name, avatar_path, position)
  select id, pg_temp.person('luis'), 'Luis', pg_temp.photo('luis'), 1
  from public.plans where name = 'Depa';
select pg_temp.heard();
delete from public.notifications;

set local role authenticated;

-- ── Asking somebody of a Plan ───────────────────────────────────────────────────────────────────

select is((select count(*)::integer from public.my_friends()), 0, 'at first, no friends');
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('beto')), 'person_not_found',
  'somebody one shares no Plan with cannot be asked'
);
select throws_ok(
  $$ select public.ask_to_be_friends('99999999-0000-4000-8000-000000000009') $$, 'person_not_found',
  'and it is the same answer as for an account that does not exist'
);
select is((select count(*)::integer from public.person_profile(pg_temp.person('beto'))), 0,
  'nor does that person have a profile');
select results_eq(
  $$ select name, state, takes_requests, friends_since is null, plans -> 0 ->> 'name'
     from public.person_profile(pg_temp.person('luis')) $$,
  $$ values ('Luis', 'none', true, true, 'Depa') $$,
  'the profile of somebody of the Plan says which ones they share'
);
select is(public.ask_to_be_friends(pg_temp.person('luis')), 'sent', 'Ana asks Luis');
select is(public.ask_to_be_friends(pg_temp.person('luis')), 'sent', 'asking again changes nothing');
select results_eq(
  $$ select is_mine, name, plans_in_common from public.my_friend_requests() $$,
  $$ values (true, 'Luis', 1) $$, 'Ana sees the one she sent'
);
reset role;
select is(pg_temp.heard(), 'Ana, Luis', 'both screens change');
select is(pg_temp.notices('luis'), 'friend_request Ana', 'and Luis gets one notice, not two');
select is(
  (select plan_id from public.notifications where user_id = pg_temp.person('luis')), null,
  'which is not about any Plan'
);
set local role authenticated;
select throws_ok(
  format('select public.answer_friend_request(%L, true)', pg_temp.request('ana', 'luis')),
  'friend_request_not_found', 'whoever sent it cannot accept it'
);
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('ana')), 'that_is_you',
  'nobody asks themselves'
);

select pg_temp.act_as('beto');
select throws_ok(
  format('select public.answer_friend_request(%L, true)', pg_temp.request('ana', 'luis')),
  'friend_request_not_found', 'nor can a third person accept it'
);
select throws_ok(
  format('select public.cancel_friend_request(%L)', pg_temp.request('ana', 'luis')),
  'friend_request_not_found', 'or cancel it'
);

select pg_temp.act_as('luis');
select results_eq(
  $$ select is_mine, name, photo_path is not null from public.my_friend_requests() $$,
  $$ values (false, 'Ana', true) $$, 'Luis sees who asks, with their photo'
);
select results_eq(
  $$ select state, request_id = pg_temp.request('ana', 'luis')
     from public.person_profile(pg_temp.person('ana')) $$,
  $$ values ('received', true) $$, 'also in the profile'
);
select lives_ok(
  format('select public.answer_friend_request(%L, true)', pg_temp.request('ana', 'luis')),
  'Luis accepts'
);
select results_eq(
  $$ select name, photo_path is not null, friends_since is not null from public.my_friends() $$,
  $$ values ('Ana', true, true) $$, 'and has a friend'
);
select is((select count(*)::integer from public.my_friend_requests()), 0, 'nothing is left to answer');
select throws_ok(
  format('select public.answer_friend_request(%L, false)', pg_temp.request('ana', 'luis')),
  'friend_request_not_found', 'an answer is only given once'
);
reset role;
select is(pg_temp.notices('luis'), 'none', 'the notice goes away with the answer');
select is(pg_temp.notices('ana'), 'friend_accepted Luis', 'Ana hears that Luis accepted');
set local role authenticated;
select pg_temp.act_as('ana');
select is(public.ask_to_be_friends(pg_temp.person('luis')), 'friends', 'friends need not ask');

-- ── Taking a friend away ────────────────────────────────────────────────────────────────────────

select lives_ok(
  format('select public.remove_friend(%L)', pg_temp.person('luis')), 'Ana removes Luis'
);
select is(pg_temp.are_friends('ana', 'luis'), false, 'for both of them');
reset role;
select is(pg_temp.notices('luis'), 'none', 'without a notice');
select is(
  (select count(*)::integer from public.plan_members where status = 'active'), 2, 'the Plan stays as it was'
);

-- ── Ignoring ────────────────────────────────────────────────────────────────────────────────────

delete from public.notifications;
set local role authenticated;
select public.ask_to_be_friends(pg_temp.person('luis'));
reset role;
select pg_temp.heard();
set local role authenticated;
select pg_temp.act_as('luis');
select public.answer_friend_request(pg_temp.request('ana', 'luis'), false);
select is((select count(*)::integer from public.my_friend_requests()), 0, 'Luis does not see it anymore');
reset role;
select is(pg_temp.heard(), 'Luis', 'Ana''s screen gets no signal');
select is(pg_temp.notices('ana'), 'none', 'nor does she get a notice');
set local role authenticated;
select pg_temp.act_as('ana');
select is(
  (select count(*)::integer from public.my_friend_requests() where is_mine), 1, 'she still sees it as sent'
);
select is(
  (select state from public.person_profile(pg_temp.person('luis'))), 'sent', 'in the profile too'
);
select is(public.ask_to_be_friends(pg_temp.person('luis')), 'sent', 'and asking again says the same');
select is(pg_temp.status('ana', 'luis'), 'ignored', 'but it does not bother Luis again');

-- Luis changes his mind: as she had asked, that is enough.
select pg_temp.act_as('luis');
select is(public.ask_to_be_friends(pg_temp.person('ana')), 'friends', 'if both want it, they are friends');
select public.remove_friend(pg_temp.person('ana'));

-- After 30 days a request is over.
select pg_temp.act_as('ana');
select public.ask_to_be_friends(pg_temp.person('luis'));
reset role;
update public.friend_requests set created_at = now() - interval '31 days' where status = 'pending';
delete from public.notifications;
set local role authenticated;
select is((select count(*)::integer from public.my_friend_requests()), 0, 'after 30 days it is gone');
select is(public.ask_to_be_friends(pg_temp.person('luis')), 'sent', 'and can be sent again');
reset role;
select is(pg_temp.notices('luis'), 'friend_request Ana', 'with its notice');

-- ── Taking a request back ───────────────────────────────────────────────────────────────────────

set local role authenticated;
select lives_ok(
  format('select public.cancel_friend_request(%L)', pg_temp.request('ana', 'luis')), 'Ana takes it back'
);
reset role;
select is(pg_temp.notices('luis'), 'none', 'and its notice goes with it');
set local role authenticated;
select public.ask_to_be_friends(pg_temp.person('luis'));
select public.cancel_friend_request(pg_temp.request('ana', 'luis'));
select public.ask_to_be_friends(pg_temp.person('luis'));
select public.cancel_friend_request(pg_temp.request('ana', 'luis'));
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('luis')), 'friend_asked_too_often',
  'three times a day is enough'
);
reset role;
delete from public.friend_requests;

-- ── One's own link ──────────────────────────────────────────────────────────────────────────────

set local role authenticated;
select matches((select code from public.my_friend_settings()), '^[A-Za-z0-9_-]{22}$', 'Ana has a link');
select is(
  (select code from public.my_friend_settings()), pg_temp.code('ana'), 'always the same one'
);
select is((select takes_requests from public.my_friend_settings()), true, 'which takes requests');
select results_eq(
  $$ select name, state from public.open_friend_code(pg_temp.code('ana')) $$,
  $$ values ('Ana', 'self') $$, 'it knows its owner'
);
select throws_ok(
  $$ select public.ask_by_friend_code(pg_temp.code('ana')) $$, 'that_is_you', 'who cannot ask themselves'
);

select pg_temp.act_as('beto');
select results_eq(
  $$ select name, photo_path, state from public.open_friend_code(pg_temp.code('ana')) $$,
  $$ values ('Ana', null::text, 'none') $$,
  'somebody new sees the name, and not the photo'
);
select is((select count(*)::integer from public.open_friend_code('nope')), 0, 'a wrong link opens nothing');
select is(public.ask_by_friend_code('nope'), false, 'and asks nobody');
select is(public.ask_by_friend_code(pg_temp.code('ana')), true, 'Beto asks with the link');
select is(
  (select state from public.open_friend_code(pg_temp.code('ana'))), 'sent', 'the link says so after it'
);
select is((select photo_path from public.my_friend_requests()), null, 'still without the photo');
select is(
  (select count(*)::integer from public.person_profile(pg_temp.person('ana'))), 0,
  'and having asked opens no profile'
);

select pg_temp.act_as('ana');
select results_eq(
  $$ select name, state, jsonb_array_length(plans) from public.person_profile(pg_temp.person('beto')) $$,
  $$ values ('Beto', 'received', 0) $$, 'Ana can look at who asks before answering'
);
select public.answer_friend_request(pg_temp.request('beto', 'ana'), true);
select is(pg_temp.are_friends('ana', 'beto'), true, 'and accepts');
select isnt(public.renew_friend_code(), null, 'Ana changes her link');
select pg_temp.act_as('dani');
select is(
  (select count(*)::integer from public.open_friend_code('AAAAAAAAAAAAAAAAAAAAAA')), 0,
  'one that is well written but nobody has opens nothing either'
);
reset role;
create temp table codes as select pg_temp.code('ana') as before, null::text as after;
grant all on codes to authenticated;
set local role authenticated;
select pg_temp.act_as('ana');
update codes set after = public.renew_friend_code();
select pg_temp.act_as('dani');
select is((select count(*)::integer from codes, public.open_friend_code(before)), 0, 'the old one is dead');
select is((select name from codes, public.open_friend_code(after)), 'Ana', 'the new one works');

-- Somebody without a name yet has nothing to introduce themselves with.
select pg_temp.act_as('eva');
select throws_ok(
  $$ select public.ask_by_friend_code(pg_temp.code('ana')) $$, 'profile_incomplete',
  'the name comes first'
);

-- ── Not taking requests ─────────────────────────────────────────────────────────────────────────

select pg_temp.act_as('ana');
select public.set_takes_requests(false);
select is((select takes_requests from public.my_friend_settings()), false, 'Ana takes no more requests');
select pg_temp.act_as('dani');
select is((select count(*)::integer from public.open_friend_code(pg_temp.code('ana'))), 0,
  'her link looks like one that does not work');
select is(public.ask_by_friend_code(pg_temp.code('ana')), false, 'and does nothing');
select pg_temp.act_as('luis');
select is(
  (select takes_requests from public.person_profile(pg_temp.person('ana'))), false,
  'in a Plan they share, the profile says it'
);
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('ana')), 'takes_no_requests',
  'and it cannot be sent'
);
select pg_temp.act_as('beto');
select is((select state from public.open_friend_code(pg_temp.code('ana'))), 'friends',
  'for a friend the link still works');
select pg_temp.act_as('ana');
select is(public.ask_to_be_friends(pg_temp.person('luis')), 'sent', 'she can still ask others');
select public.cancel_friend_request(pg_temp.request('ana', 'luis'));
select public.set_takes_requests(true);

-- ── Blocking ────────────────────────────────────────────────────────────────────────────────────

select throws_ok(
  format('select public.block_person(%L)', pg_temp.person('dani')), 'person_not_found',
  'blocking says nothing about who has an account'
);
reset role;
select pg_temp.heard();
delete from public.notifications;
delete from public.friend_requests;
set local role authenticated;
select lives_ok(format('select public.block_person(%L)', pg_temp.person('beto')), 'Ana blocks Beto');
select is(pg_temp.are_friends('ana', 'beto'), false, 'they are not friends anymore');
select results_eq(
  $$ select name from public.my_blocks() $$, $$ values ('Beto') $$, 'she sees whom she blocked'
);
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('beto')), 'person_not_found',
  'and does not ask him by mistake'
);
reset role;
select is(pg_temp.heard(), 'Ana, Beto', 'Beto hears the same as when somebody stops being a friend');

set local role authenticated;
select pg_temp.act_as('beto');
select is((select count(*)::integer from public.my_blocks()), 0, 'nothing tells Beto');
select is(
  (select count(*)::integer from public.open_friend_code(pg_temp.code('ana'))), 0,
  'her link looks like one that does not work'
);

-- Luis shares a Plan with her, so what he sends has to look the same as always.
select pg_temp.act_as('ana');
select public.block_person(pg_temp.person('luis'));
select is(
  (select state from public.person_profile(pg_temp.person('luis'))), 'blocked', 'Ana sees it in the profile'
);
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('luis')), 'person_blocked',
  'first she has to unblock him'
);
reset role;
select is(pg_temp.heard(), 'Ana', 'with nothing between them, Luis gets no signal');
set local role authenticated;
select pg_temp.act_as('luis');
select is(
  (select state from public.person_profile(pg_temp.person('ana'))), 'none', 'Luis sees nothing different'
);
select is(public.ask_to_be_friends(pg_temp.person('ana')), 'sent', 'his request looks sent');
select is((select state from public.person_profile(pg_temp.person('ana'))), 'sent', 'and stays so');
reset role;
select is(pg_temp.heard(), 'Luis', 'but Ana hears nothing');
select is(pg_temp.notices('ana'), 'none', 'and gets no notice');
set local role authenticated;
select pg_temp.act_as('ana');
select is((select count(*)::integer from public.my_friend_requests()), 0, 'nor a request');
select lives_ok(format('select public.unblock_person(%L)', pg_temp.person('luis')), 'she unblocks him');
select is(
  (select state from public.person_profile(pg_temp.person('luis'))), 'none', 'and it is as at the start'
);

-- A request that was waiting when they block: gone for who blocks, the same for who sent it.
select pg_temp.act_as('luis');
select public.cancel_friend_request(pg_temp.request('luis', 'ana'));
select public.ask_to_be_friends(pg_temp.person('ana'));
select pg_temp.act_as('ana');
select public.block_person(pg_temp.person('luis'));
select is((select count(*)::integer from public.my_friend_requests()), 0, 'it leaves with the block');
select pg_temp.act_as('luis');
select is((select count(*)::integer from public.my_friend_requests()), 1, 'Luis still sees it as sent');
reset role;
select is(pg_temp.notices('ana'), 'none', 'and the notice is gone');

-- ── Limits ──────────────────────────────────────────────────────────────────────────────────────

delete from public.user_blocks;
delete from public.friend_requests;
insert into auth.users (id, email)
  select ('10000000-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid, number || '@example.com'
  from generate_series(1, 500) as number;
insert into public.friend_requests (from_id, to_id, status, created_at)
  select pg_temp.person('ana'), ('10000000-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid,
    'pending', now() - interval '1 hour'
  from generate_series(1, 20) as number;
set local role authenticated;
select pg_temp.act_as('ana');
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('luis')), 'too_many_friend_requests',
  'twenty requests a day'
);
reset role;
update public.friend_requests set created_at = now() - interval '2 days';
insert into public.friend_requests (from_id, to_id, status, created_at)
  select pg_temp.person('ana'), ('10000000-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid,
    'pending', now() - interval '2 days'
  from generate_series(21, 100) as number;
set local role authenticated;
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('luis')), 'too_many_friend_requests',
  'and a hundred waiting'
);
reset role;
delete from public.friend_requests;
insert into public.friendships (person_a, person_b)
  select ('10000000-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid, pg_temp.person('ana')
  from generate_series(1, 500) as number;
set local role authenticated;
select throws_ok(
  format('select public.ask_to_be_friends(%L)', pg_temp.person('luis')), 'too_many_friends',
  'five hundred friends'
);
select pg_temp.act_as('luis');
select public.ask_to_be_friends(pg_temp.person('ana'));
select pg_temp.act_as('ana');
select throws_ok(
  format('select public.answer_friend_request(%L, true)', pg_temp.request('luis', 'ana')),
  'too_many_friends', 'also when accepting'
);
reset role;
delete from public.friendships;

-- ── Photos ──────────────────────────────────────────────────────────────────────────────────────

delete from public.friend_requests;
set local role authenticated;
select pg_temp.act_as('dani');
select is(pg_temp.photos(), 'none', 'no friends, no photos');
select public.ask_by_friend_code(pg_temp.code('ana'));
select is(pg_temp.photos(), 'none', 'asking somebody does not show their photo');
select pg_temp.act_as('ana');
select is(pg_temp.photos(), 'Dani, Luis', 'whoever is asked sees it, besides those of their Plans');
select public.answer_friend_request(pg_temp.request('dani', 'ana'), true);
select pg_temp.act_as('dani');
select is(pg_temp.photos(), 'Ana', 'friends see each other');
select public.remove_friend(pg_temp.person('ana'));
select is(pg_temp.photos(), 'none', 'until they are not');

-- ── What is forgotten ───────────────────────────────────────────────────────────────────────────

select public.ask_by_friend_code(pg_temp.code('ana'));
select pg_temp.act_as('luis');
select public.ask_to_be_friends(pg_temp.person('ana'));
reset role;
delete from public.notifications where kind = 'friend_accepted';
select is(
  pg_temp.notices('ana'), 'friend_request Dani, friend_request Luis', 'two people wait for an answer'
);
update public.friend_requests set created_at = now() - interval '30 days'
  where from_id = pg_temp.person('luis');
select public.run_daily_tasks();
select is(pg_temp.notices('ana'), 'friend_request Dani', 'the daily task takes the old one away');
insert into public.friendships values (pg_temp.person('ana'), pg_temp.person('dani'));
insert into public.user_blocks values (pg_temp.person('dani'), pg_temp.person('beto'));
delete from auth.users where id = pg_temp.person('dani');
select is(
  (select count(*)::integer from public.friendships)
    + (select count(*)::integer from public.friend_requests)
    + (select count(*)::integer from public.user_blocks),
  0, 'an account that is deleted leaves nothing'
);
select is(pg_temp.notices('ana'), 'none', 'not even a notice with its name');

select * from finish();
rollback;
