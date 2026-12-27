begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Ana and Luis share a Plan; Beto is a stranger with a Plan of his own.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com');
update public.profiles set display_name = 'Persona';

create function pg_temp.act_as(id text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', id)::text, true)
$$;
create function pg_temp.plan_of(name text) returns uuid language sql security definer as $$
  select id from public.plans where plans.name = plan_of.name order by created_at desc limit 1
$$;
create function pg_temp.photo(number integer, in_plan text) returns text
language sql security definer as $$
  select pg_temp.plan_of(in_plan) || '/ffffffff-0000-4000-8000-' || lpad(number::text, 12, '0') || '.jpg'
$$;
-- A mark with that many bits turned on, from the first one.
create function pg_temp.mark(bits integer) returns text language sql immutable as $$
  select string_agg(to_hex(rpad(substr(repeat('1', bits), place, 4), 4, '0')::bit(4)::integer), '' order by place)
  from generate_series(1, 253, 4) as place
$$;
create function pg_temp.add(number integer, in_plan text, title text) returns void language sql as $$
  select public.create_expense(
    pg_temp.plan_of(in_plan), ('eeeeeeee-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid,
    title, 10000, current_date, 'food', 'equal',
    jsonb_build_array(jsonb_build_object('member_id', me.id, 'amount_minor', 10000)),
    jsonb_build_array(jsonb_build_object('member_id', me.id, 'value', 1)),
    receipt_path => pg_temp.photo(number, in_plan)
  )
  from public.plan_members as me
  where me.plan_id = pg_temp.plan_of(in_plan) and me.user_id = auth.uid()
$$;
create function pg_temp.same_as(mark text, in_plan text) returns text language sql as $$
  select description from public.find_same_ticket(pg_temp.plan_of(in_plan), mark)
$$;

grant execute on all functions in schema pg_temp to authenticated;
set local role authenticated;
select pg_temp.act_as('dddddddd-0000-4000-8000-000000000004');
select public.create_plan('Ajeno', '🏝️', 'MXN');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select public.create_plan('Compartido', '🏝️', 'MXN');
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position)
  values (pg_temp.plan_of('Compartido'), 'bbbbbbbb-0000-4000-8000-000000000002', 'Luis', 'member', 1);

insert into storage.objects (bucket_id, name, user_metadata) values
  ('receipts', pg_temp.photo(1, 'Compartido'), jsonb_build_object('mark', pg_temp.mark(100))),
  ('receipts', pg_temp.photo(2, 'Compartido'), jsonb_build_object('mark', pg_temp.mark(120))),
  -- From before the marks, and one that somebody made up.
  ('receipts', pg_temp.photo(3, 'Compartido'), null),
  ('receipts', pg_temp.photo(4, 'Compartido'), '{"mark": "zz"}'),
  ('receipts', pg_temp.photo(5, 'Ajeno'), jsonb_build_object('mark', pg_temp.mark(100)));

select is(length(pg_temp.mark(100)), 64, 'the marks of these tests are as long as the real ones');

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.add(1, 'Compartido', 'Tacos');
select pg_temp.add(2, 'Compartido', 'Súper');
select pg_temp.add(3, 'Compartido', 'Antiguo');
select pg_temp.add(4, 'Compartido', 'Inventado');

select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is(pg_temp.same_as(pg_temp.mark(100), 'Compartido'), 'Tacos', 'the photo that somebody else uploaded');
select is(pg_temp.same_as(pg_temp.mark(60), 'Compartido'), 'Tacos', 'also with 40 bits of difference');
select is(pg_temp.same_as(pg_temp.mark(59), 'Compartido'), null, 'with one more it is another ticket');
select is(pg_temp.same_as(pg_temp.mark(118), 'Compartido'), 'Súper', 'among several, the closest one');
select is(pg_temp.same_as('zz', 'Compartido'), null, 'what is not a mark finds nothing');
select is(pg_temp.same_as(null, 'Compartido'), null, 'nor does no mark at all');
select is(pg_temp.same_as(pg_temp.mark(100), 'Ajeno'), null, 'nothing is said about the Plan of a stranger');

select pg_temp.act_as('dddddddd-0000-4000-8000-000000000004');
select is(pg_temp.same_as(pg_temp.mark(100), 'Compartido'), null, 'and a stranger finds nothing in this one');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select public.delete_expense(pg_temp.plan_of('Compartido'), 'eeeeeeee-0000-4000-8000-000000000001');
select is(pg_temp.same_as(pg_temp.mark(90), 'Compartido'), 'Súper', 'what is in the trash does not count');
select is(pg_temp.same_as(pg_temp.mark(70), 'Compartido'), null, 'not even if it was the only one');

select * from finish();
rollback;
