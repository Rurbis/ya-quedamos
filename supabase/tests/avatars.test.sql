begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com');
insert into storage.objects (bucket_id, name) values
  ('avatars', 'bbbbbbbb-0000-4000-8000-000000000002/11111111-2222-4333-8444-555555555555.jpg');

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'avatars' $$,
  $$ values (false, 102400::bigint, array['image/jpeg']) $$,
  'the bucket is private and only takes small JPEG files'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';

select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/11111111-2222-4333-8444-555555555555.jpg') $$,
  'a person uploads to their own folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', 'bbbbbbbb-0000-4000-8000-000000000002/99999999-2222-4333-8444-555555555555.jpg') $$,
  '42501', null, 'nobody uploads to another person''s folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'photo.jpg') $$,
  '42501', null, 'nobody uploads outside a folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/page.html') $$,
  '42501', null, 'only names the app creates'
);
select results_eq(
  'select name from storage.objects',
  array['aaaaaaaa-0000-4000-8000-000000000001/11111111-2222-4333-8444-555555555555.jpg'],
  'a person sees only their own photo'
);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     select 'avatars', 'aaaaaaaa-0000-4000-8000-000000000001/00000000-2222-4333-8444-' || lpad(n::text, 12, '0') || '.jpg'
     from generate_series(1, 9) n $$,
  'a person has room for 10 photos'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/99999999-2222-4333-8444-555555555555.jpg') $$,
  '42501', null, 'and not for one more'
);
select results_eq(
  $$ with changed as (update storage.objects set name = 'x' returning id) select count(*) from changed $$,
  array[0::bigint], 'photos are replaced, never edited or moved'
);

-- The Storage API sets this before deleting; it is what lets the policy decide instead of the trigger.
set local storage.allow_delete_query = 'true';
select results_eq(
  $$ with gone as (delete from storage.objects returning name) select count(*) from gone $$,
  array[10::bigint], 'a person deletes only their own photos'
);

reset role;
select is(
  (select count(*) from storage.objects
   where name like 'bbbbbbbb-0000-4000-8000-000000000002/%'), 1::bigint,
  'the photo of Luis is still there'
);

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select is_empty('select name from storage.objects', 'without a session no photo is seen');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/22222222-2222-4333-8444-555555555555.jpg') $$,
  '42501', null, 'without a session nothing is uploaded'
);

select * from finish();
rollback;
