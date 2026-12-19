begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- Ana and Luis sign up; the metadata is what a person could have written about themselves.
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com', '{"full_name": "Ana"}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com', null);

select results_eq(
  $$ select id::text, display_name, theme from public.profiles
     where id in ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002')
     order by id $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000001', null::text, 'system'),
            ('bbbbbbbb-0000-4000-8000-000000000002', null::text, 'system') $$,
  'signing up creates an empty profile'
);

-- ── Ana ──────────────────────────────────────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';

select results_eq(
  'select id::text from public.profiles',
  array['aaaaaaaa-0000-4000-8000-000000000001'],
  'a person reads their own profile and nobody else''s'
);

select lives_ok(
  $$ update public.profiles set display_name = 'Ana García', theme = 'dark',
       avatar_path = 'aaaaaaaa-0000-4000-8000-000000000001/11111111-2222-4333-8444-555555555555.jpg'
     where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'a person changes their name, photo and theme'
);

-- Without a WHERE this tries to change every profile: only her own may change.
select results_eq(
  $$ with changed as (update public.profiles set theme = 'light' returning id) select count(*) from changed $$,
  array[1::bigint],
  'a person changes only their own profile'
);

select throws_ok(
  $$ update public.profiles set id = 'bbbbbbbb-0000-4000-8000-000000000002' $$,
  '42501', null, 'nobody changes their id'
);
select throws_ok(
  $$ update public.profiles set created_at = now() - interval '1 year' $$,
  '42501', null, 'nobody changes when they joined'
);
select throws_ok(
  $$ update public.profiles set updated_at = now() - interval '1 year' $$,
  '42501', null, 'nobody changes the date of the last change'
);
select throws_ok(
  $$ insert into public.profiles (id) values ('cccccccc-0000-4000-8000-000000000003') $$,
  '42501', null, 'nobody creates profiles by hand'
);
select throws_ok('delete from public.profiles', '42501', null, 'nobody deletes profiles by hand');
select throws_ok('truncate public.profiles', '42501', null, 'nobody empties the table');

-- Names
select lives_ok($$ update public.profiles set display_name = 'A' $$, 'a name can be one letter');
select lives_ok(
  $$ update public.profiles set display_name = repeat('ñ', 40) $$, 'a name can have 40 characters'
);
select lives_ok($$ update public.profiles set display_name = 'Sofía 👩‍🚀' $$, 'a name can have emoji');
select throws_ok($$ update public.profiles set display_name = '' $$, '23514', null, 'not empty');
select throws_ok(
  $$ update public.profiles set display_name = repeat('a', 41) $$, '23514', null, 'not 41 characters'
);
select throws_ok($$ update public.profiles set display_name = ' Ana' $$, '23514', null, 'no space first');
select throws_ok($$ update public.profiles set display_name = 'Ana ' $$, '23514', null, 'no space last');
select throws_ok($$ update public.profiles set display_name = 'A  G' $$, '23514', null, 'no double spaces');
select throws_ok(
  $$ update public.profiles set display_name = E'Ana\nGarcía' $$, '23514', null, 'no line breaks'
);
select throws_ok(
  $$ update public.profiles set display_name = E'\u200b' $$, '23514', null, 'no invisible names'
);
select throws_ok(
  $$ update public.profiles set display_name = E'Ana\u202e' $$, '23514', null, 'no text that runs backwards'
);

-- Photo and theme
select throws_ok(
  $$ update public.profiles set
       avatar_path = 'bbbbbbbb-0000-4000-8000-000000000002/11111111-2222-4333-8444-555555555555.jpg' $$,
  '23514', null, 'nobody uses a photo from another person''s folder'
);
select throws_ok(
  $$ update public.profiles set avatar_path = 'https://example.com/photo.jpg' $$,
  '23514', null, 'nobody uses a photo from another site'
);
select throws_ok($$ update public.profiles set theme = 'neon' $$, '23514', null, 'only known themes');

reset role;
select is(
  (select theme from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  'system', 'the profile of Luis did not change'
);

-- ── Nobody signed in ─────────────────────────────────────────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok('select * from public.profiles', '42501', null, 'without a session nothing is read');
select throws_ok(
  $$ update public.profiles set theme = 'dark' $$, '42501', null, 'without a session nothing is changed'
);

-- ── A session without a person ───────────────────────────────────────────────────────────────────
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role": "authenticated"}';
select is_empty('select * from public.profiles', 'a token without a person reads nothing');

reset role;
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is_empty(
  $$ select id from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'the profile goes away with the account'
);

select * from finish();
rollback;
