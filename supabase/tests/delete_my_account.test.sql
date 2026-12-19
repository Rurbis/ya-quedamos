begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com');
insert into auth.sessions (id, user_id, created_at) values
  ('a0000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000001', now() - interval '16 minutes'),
  ('a0000000-0000-4000-8000-00000000000b', 'aaaaaaaa-0000-4000-8000-000000000001', now() - interval '14 minutes'),
  ('b0000000-0000-4000-8000-00000000000c', 'bbbbbbbb-0000-4000-8000-000000000002', now());
insert into storage.objects (bucket_id, name) values
  ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/11111111-2222-4333-8444-555555555555.jpg');

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok('select public.delete_my_account()', '42501', null, 'it needs a session');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated", "session_id": "a0000000-0000-4000-8000-00000000000a"}';
select throws_ok(
  'select public.delete_my_account()', 'recent_sign_in_required', 'a sign-in of 16 minutes ago is too old'
);

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated", "session_id": "b0000000-0000-4000-8000-00000000000c"}';
select throws_ok(
  'select public.delete_my_account()', 'recent_sign_in_required', 'the recent session of another person does not count'
);

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok(
  'select public.delete_my_account()', 'recent_sign_in_required', 'a token without a session does not count'
);

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated", "session_id": "a0000000-0000-4000-8000-00000000000b"}';
select throws_ok(
  'select public.delete_my_account()', 'photo_not_deleted', 'the photo has to go first'
);

reset role;
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'avatars';
set local role authenticated;
select lives_ok('select public.delete_my_account()', 'a recent sign-in deletes the account');

reset role;
select results_eq(
  $$ select email::text from auth.users where email in ('ana@example.com', 'luis@example.com') $$,
  array['luis@example.com'], 'only that account is gone'
);
select is_empty(
  $$ select id from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'its profile is gone'
);
select is_empty(
  $$ select id from auth.sessions where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'its sessions are gone on every device'
);

select * from finish();
rollback;
