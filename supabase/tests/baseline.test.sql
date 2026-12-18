-- Rules every table must follow, whichever module adds it (ADR-0003).
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select is_empty(
  $$ select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity $$,
  'every table has row level security'
);

select is_empty(
  $$ select table_name, privilege_type from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon', 'PUBLIC') $$,
  'without a session there is no permission on any table'
);

select is_empty(
  $$ select proname from pg_proc
     where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       and has_function_privilege('anon', oid, 'execute') $$,
  'without a session there is no function to call'
);

select is_empty(
  $$ select proname from pg_proc
     where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       and prosecdef and not coalesce(proconfig @> array['search_path=""'], false) $$,
  'functions that run as their owner have an empty search path'
);

select ok(
  not has_schema_privilege('authenticated', 'private', 'usage'),
  'the private schema is closed to signed-in people'
);

select * from finish();
rollback;
