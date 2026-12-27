begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- The end-to-end tests leave things in the same database. The rollback brings them back.
delete from public.plans;
delete from private.receipt_scans;
delete from private.platform_alerts;
update private.scan_settings
  set is_on = true, monthly_per_person = 30, daily_total = 100, paused_until = null;

-- Ana creates the Plan, Luis and Sofía are in it, Beto is a stranger with a Plan of his own.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ana@example.com'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'luis@example.com'),
  ('cccccccc-0000-4000-8000-000000000003', 'sofia@example.com'),
  ('dddddddd-0000-4000-8000-000000000004', 'beto@example.com');
update public.profiles set display_name = case id
    when 'aaaaaaaa-0000-4000-8000-000000000001' then 'Ana'
    when 'bbbbbbbb-0000-4000-8000-000000000002' then 'Luis'
    when 'cccccccc-0000-4000-8000-000000000003' then 'Sofía'
    when 'dddddddd-0000-4000-8000-000000000004' then 'Beto'
  end;

create function pg_temp.person(who text) returns uuid language sql immutable as $$
  select (case who
    when 'ana' then 'aaaaaaaa-0000-4000-8000-000000000001'
    when 'luis' then 'bbbbbbbb-0000-4000-8000-000000000002'
    when 'sofia' then 'cccccccc-0000-4000-8000-000000000003'
    when 'beto' then 'dddddddd-0000-4000-8000-000000000004'
  end)::uuid
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', pg_temp.person(who))::text, true)
$$;
create function pg_temp.plan_of(name text) returns uuid language sql security definer as $$
  select id from public.plans where plans.name = plan_of.name
$$;
create function pg_temp.member(who text, in_plan text default 'Playa') returns uuid
language sql security definer as $$
  select id from public.plan_members where plan_id = pg_temp.plan_of(in_plan) and display_name = who
$$;
create function pg_temp.expense(number integer) returns uuid language sql immutable as $$
  select ('eeeeeeee-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid
$$;
-- Photos by number: pg_temp.photo(7) is always the same one.
create function pg_temp.photo(number integer, in_plan text default 'Playa') returns text
language sql security definer as $$
  select pg_temp.plan_of(in_plan) || '/ffffffff-0000-4000-8000-' || lpad(number::text, 12, '0') || '.jpg'
$$;
-- pg_temp.items('[["Tacos", 9000, "Ana", "Luis"], ["Agua", 2000, "Ana"]]'), as the browser sends them.
create function pg_temp.items(list jsonb) returns jsonb language sql as $$
  select jsonb_agg(
    jsonb_build_object(
      'name', item.value -> 0, 'amount_minor', item.value -> 1,
      'member_ids', coalesce((
        select jsonb_agg(pg_temp.member(who.value #>> '{}') order by who.place)
        from jsonb_array_elements(item.value) with ordinality as who (value, place)
        where who.place > 2
      ), '[]')
    ) order by item.place
  )
  from jsonb_array_elements(list) with ordinality as item (value, place)
$$;
create function pg_temp.add(
  number integer, amount bigint, items jsonb, photo text default null, method text default 'items',
  split jsonb default '[]'
) returns void language sql as $$
  select public.create_expense(
    pg_temp.plan_of('Playa'), pg_temp.expense(number), 'La cena', amount, current_date, 'food',
    method, jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', amount)),
    split, items => pg_temp.items(items), receipt_path => photo)
$$;
create function pg_temp.edit(
  number integer, version integer, amount bigint, items jsonb, photo text default null,
  method text default 'items', split jsonb default '[]'
) returns void language sql as $$
  select public.update_expense(
    pg_temp.plan_of('Playa'), pg_temp.expense(number), version, 'La cena', amount, current_date, 'food',
    method, jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', amount)),
    split, items => pg_temp.items(items), receipt_path => photo)
$$;
-- pg_temp.add_bill(30, 27000, '[["Tacos", 9000, "Ana"]]', '{"tip": 900}'): with the rest of the bill.
create function pg_temp.bill(list jsonb, extras jsonb) returns jsonb language sql as $$
  select coalesce(pg_temp.items(list), '[]') || coalesce((
    select jsonb_agg(jsonb_build_object(
      'kind', extra.key, 'name', extra.key, 'amount_minor', extra.value, 'member_ids', '[]'::jsonb
    ) order by extra.key)
    from jsonb_each(extras) as extra
  ), '[]')
$$;
create function pg_temp.add_bill(number integer, amount bigint, list jsonb, extras jsonb) returns void
language sql as $$
  select public.create_expense(
    pg_temp.plan_of('Playa'), pg_temp.expense(number), 'La cena', amount, current_date, 'food', 'items',
    jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', amount)), '[]',
    items => pg_temp.bill(list, extras))
$$;
create function pg_temp.edit_bill(number integer, version integer, amount bigint, list jsonb, extras jsonb)
returns void language sql as $$
  select public.update_expense(
    pg_temp.plan_of('Playa'), pg_temp.expense(number), version, 'La cena', amount, current_date, 'food', 'items',
    jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', amount)), '[]',
    items => pg_temp.bill(list, extras))
$$;
-- What an expense leaves each person to pay, e.g. {"Ana": 500}.
create function pg_temp.parts(number integer) returns jsonb language sql security definer as $$
  select jsonb_object_agg(member.display_name, part.amount_minor)
  from public.expense_splits as part join public.plan_members as member on member.id = part.member_id
  where part.expense_id = pg_temp.expense(number)
$$;
create function pg_temp.last_changes() returns jsonb language sql security definer as $$
  select changes from public.activity_log
  where plan_id = pg_temp.plan_of('Playa') order by id desc limit 1
$$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.act_as('ana');
select public.create_plan('Playa', '🏖️', 'MXN');
reset role;
insert into public.plan_members (plan_id, user_id, display_name, role, position) values
  (pg_temp.plan_of('Playa'), pg_temp.person('luis'), 'Luis', 'member', 1),
  (pg_temp.plan_of('Playa'), pg_temp.person('sofia'), 'Sofía', 'member', 2);
set local role authenticated;
select pg_temp.act_as('beto');
select public.create_plan('Depa', '🏠', 'MXN');

-- ── Splitting by item ───────────────────────────────────────────────────────────────────────────
-- The same cases as src/lib/money/split-items.test.ts: the browser draws what the database saves.

select pg_temp.act_as('luis');
select lives_ok(
  $$ select pg_temp.add(1, 20000, '[["Tacos", 12000, "Ana"], ["Agua", 8000, "Luis"]]') $$,
  'each person pays what they had'
);
select is(pg_temp.parts(1), '{"Ana": 12000, "Luis": 8000}', 'and whoever had nothing is not in it');
select lives_ok(
  $$ select pg_temp.add(2, 23000, '[["Tacos", 12000, "Ana"], ["Agua", 8000, "Luis"]]') $$, 'with a tip'
);
select is(pg_temp.parts(2), '{"Ana": 13800, "Luis": 9200}', 'the tip follows what each person had');
select lives_ok(
  $$ select pg_temp.add(3, 15000, '[["Tacos", 12000, "Ana"], ["Agua", 8000, "Luis"]]') $$, 'with a discount'
);
select is(pg_temp.parts(3), '{"Ana": 9000, "Luis": 6000}', 'the discount too');
select lives_ok(
  $$ select pg_temp.add(4, 13000, '[["Pizza", 1000, "Ana", "Luis", "Sofía"], ["Pizza", 1000, "Ana", "Luis", "Sofía"],
       ["Pizza", 1000, "Ana", "Luis", "Sofía"], ["Vino", 10000, "Sofía"]]') $$,
  'several things are shared'
);
select is(
  pg_temp.parts(4), '{"Ana": 1000, "Luis": 1000, "Sofía": 11000}',
  'the leftover centavos of each item do not pile up on the first person'
);
select lives_ok(
  $$ select pg_temp.add(5, 10000, '[["Pizza", 10000, "Sofía", "Ana", "Luis"]]') $$, 'one thing among three'
);
select is(
  pg_temp.parts(5), '{"Ana": 3334, "Luis": 3333, "Sofía": 3333}',
  'the extra centavo goes to whoever arrived first, in any order they were marked'
);
select lives_ok(
  $$ select pg_temp.add(6, 100000000000, '[["Yate", 60000000000, "Ana", "Luis", "Sofía"], ["Isla", 40000000000, "Luis"]]') $$,
  'the largest amount fits'
);
select is(
  pg_temp.parts(6), '{"Ana": 20000000000, "Luis": 60000000000, "Sofía": 20000000000}', 'and it is still exact'
);
select is(
  (select sum(part.amount_minor) from public.expense_splits as part
   join public.expenses as expense on expense.id = part.expense_id),
  (select sum(amount_minor) from public.expenses), 'every expense adds up'
);
select results_eq(
  $$ select item.position, item.name, item.amount_minor, count(taken.member_id)
     from public.expense_items as item join public.expense_item_members as taken using (expense_id, position)
     where item.expense_id = pg_temp.expense(4) group by 1, 2, 3 order by 1 $$,
  $$ values (1::smallint, 'Pizza', 1000::bigint, 3::bigint), (2::smallint, 'Pizza', 1000, 3),
       (3::smallint, 'Pizza', 1000, 3), (4::smallint, 'Vino', 10000, 1) $$,
  'the items are kept in the order of the ticket'
);

select throws_ok(
  $$ select pg_temp.add(20, 1000, '[["Tacos", 1000, "Ana"], ["Agua", 500]]') $$, 'items_do_not_add_up',
  'nothing is left without an owner'
);
select throws_ok($$ select pg_temp.add(20, 1000, '[]') $$, 'items_do_not_add_up', 'by item needs items');
select throws_ok(
  $$ select public.create_expense(
       pg_temp.plan_of('Playa'), pg_temp.expense(20), 'La cena', 1000, current_date, 'food', 'items',
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 1000)), '[]') $$,
  'items_do_not_add_up', 'also when they were not sent'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, (select jsonb_agg('["Chicle", 10, "Ana"]'::jsonb) from generate_series(1, 101))) $$,
  'items_do_not_add_up', 'no more than 100'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '[["Yate", 60000000000, "Ana"], ["Isla", 40000000001, "Ana"]]') $$,
  'items_do_not_add_up', 'too much money'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '[["Gratis", 0, "Ana"]]') $$, '23514', null, 'an item costs something'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '[["Descuento", -100, "Ana"], ["Tacos", 1000, "Ana"]]') $$, '23514', null,
  'nor is it a discount'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '[[" ", 1000, "Ana"]]') $$, '23514', null, 'an item has a name'
);
select throws_ok(
  $$ select pg_temp.add(20, 1000, '[["Tacos", 1000, "Ana", "Ana"]]') $$, '23505', null, 'nobody has the same thing twice'
);
select throws_ok(
  $$ select public.create_expense(
       pg_temp.plan_of('Playa'), pg_temp.expense(20), 'La cena', 1000, current_date, 'food', 'items',
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 1000)), '[]',
       items => jsonb_build_array(jsonb_build_object('name', 'Tacos', 'amount_minor', 1000,
         'member_ids', jsonb_build_array(pg_temp.member('Beto', 'Depa'))))) $$,
  'member_not_found', 'nobody from another Plan has anything'
);
select is((select count(*) from public.expenses), 6::bigint, 'none of those was saved');

select lives_ok(
  $$ select pg_temp.edit(1, 1, 20000, '[["Tacos", 12000, "Ana", "Sofía"], ["Agua", 8000, "Luis"]]') $$, 'who had what can change'
);
select is(pg_temp.parts(1), '{"Ana": 6000, "Luis": 8000, "Sofía": 6000}', 'and the parts follow');
select is(
  (select array_agg(key order by key) from jsonb_object_keys(pg_temp.last_changes()) as key),
  array['items', 'split', 'title'], 'the history says that the items and the people changed'
);
select is(pg_temp.last_changes() #> '{items,1,count}', '2'::jsonb, 'how many there are');
select lives_ok(
  $$ select pg_temp.edit(1, 2, 20000, '[["Tacos", 12000, "Ana", "Sofía"], ["Agua", 8000, "Luis"]]') $$, 'saving without changes'
);
select is(
  (select version from public.expenses where id = pg_temp.expense(1)), 3, 'is fine'
);
select lives_ok(
  $$ select pg_temp.edit(1, 3, 20000, null, null, 'equal',
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'value', 1))) $$,
  'it can go back to equal parts'
);
select is_empty(
  $$ select 1 from public.expense_items where expense_id = pg_temp.expense(1) $$, 'without leaving its items behind'
);
select is(pg_temp.last_changes() -> 'items' -> 1, 'null'::jsonb, 'and the history says so');

-- The discount, the tip and the rest of the bill.
select lives_ok(
  $$ select pg_temp.add_bill(30, 27000, '[["Ensalada", 10000, "Ana"], ["Pizza", 20000, "Luis"]]', '{"discount": 3000}') $$,
  'a discount is written down'
);
select is(pg_temp.parts(30), '{"Ana": 9000, "Luis": 18000}', 'and is taken off each one, following what they had');
select results_eq(
  $$ select kind, name, amount_minor, position from public.expense_items
     where expense_id = pg_temp.expense(30) order by position $$,
  $$ values ('item', 'Ensalada', 10000::bigint, 1::smallint), ('item', 'Pizza', 20000, 2::smallint),
       ('discount', 'discount', 3000, 3::smallint) $$,
  'it is kept after the items'
);
select lives_ok(
  $$ select pg_temp.edit_bill(30, 1, 32000, '[["Ensalada", 10000, "Ana"], ["Pizza", 20000, "Luis"]]',
       '{"discount": 3000, "tip": 4000, "tax": 500, "other": 500}') $$, 'with one of each'
);
select is(
  (select array_agg(key order by key) from jsonb_object_keys(pg_temp.last_changes()) as key),
  array['amount_minor', 'extras', 'payers', 'title'], 'the history does not say that the items changed'
);
select is(
  pg_temp.last_changes() -> 'extras',
  '[{"discount": 3000}, {"discount": 3000, "tip": 4000, "tax": 500, "other": 500}]'::jsonb,
  'it says what the discount and the tip were, and are'
);
select lives_ok(
  $$ select pg_temp.edit_bill(30, 2, 32000, '[["Ensalada", 10000, "Ana"], ["Pizza", 20000, "Luis"]]', '{}') $$,
  'they can be taken away'
);
select is(pg_temp.last_changes() #> '{extras,1}', 'null'::jsonb, 'and the history says so');
select throws_ok(
  $$ select pg_temp.add_bill(20, 1000, '[]', '{"tip": 1000}') $$, 'items_do_not_add_up',
  'a tip alone is not something that somebody had'
);
select throws_ok(
  $$ select pg_temp.add_bill(20, 1000, '[["Tacos", 1000, "Ana"]]', '{"tip": 0}') $$, '23514', null, 'a tip is something'
);
select throws_ok(
  $$ select pg_temp.add_bill(20, 1000, '[["Tacos", 1000, "Ana"]]', '{"discount": -100}') $$, '23514', null,
  'a discount is written without its minus'
);
select throws_ok(
  $$ select pg_temp.add_bill(20, 1000, '[["Tacos", 1000, "Ana"]]', '{"gift": 100}') $$, '23514', null, 'nothing else is known'
);
select throws_ok(
  $$ select public.create_expense(
       pg_temp.plan_of('Playa'), pg_temp.expense(20), 'La cena', 1000, current_date, 'food', 'items',
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 1000)), '[]',
       items => pg_temp.items('[["Tacos", 1000, "Ana"]]')
         || jsonb_build_object('kind', 'tip', 'name', 'Propina', 'amount_minor', 100, 'member_ids', '[]'::jsonb)
         || jsonb_build_object('kind', 'tip', 'name', 'Propina', 'amount_minor', 100, 'member_ids', '[]'::jsonb)) $$,
  '23505', null, 'one tip is enough'
);
select throws_ok(
  $$ select public.create_expense(
       pg_temp.plan_of('Playa'), pg_temp.expense(20), 'La cena', 1000, current_date, 'food', 'items',
       jsonb_build_array(jsonb_build_object('member_id', pg_temp.member('Ana'), 'amount_minor', 1000)), '[]',
       items => pg_temp.items('[["Tacos", 1000, "Ana"]]') || jsonb_build_object('kind', 'tip', 'name', 'Propina',
         'amount_minor', 100, 'member_ids', jsonb_build_array(pg_temp.member('Luis')))) $$,
  'items_do_not_add_up', 'the tip belongs to nobody'
);

select throws_ok('insert into public.expense_items default values', '42501', null, 'nobody writes in the table of items');
select throws_ok('delete from public.expense_item_members', '42501', null, 'nor changes who had what');
select pg_temp.act_as('beto');
select is_empty('select 1 from public.expense_items', 'a stranger reads no items');
select is_empty('select 1 from public.expense_item_members', 'nor who had them');

-- ── The photo of the ticket ─────────────────────────────────────────────────────────────────────

select pg_temp.act_as('luis');
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'receipts' $$,
  $$ select false, 512000::bigint, array['image/jpeg'] where false $$,
  'people do not see how the storage is set up'
);
reset role;
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'receipts' $$,
  $$ values (false, 512000::bigint, array['image/jpeg']) $$,
  'the bucket is private and only takes small JPEG files'
);
set local role authenticated;

select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id) values
       ('receipts', pg_temp.photo(1), pg_temp.person('luis')::text),
       ('receipts', pg_temp.photo(2), pg_temp.person('luis')::text) $$,
  'a member uploads a ticket to their Plan'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('receipts', pg_temp.photo(1, 'Depa')) $$, '42501', null,
  'and to no other'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('receipts', pg_temp.plan_of('Playa') || '/ticket.html') $$,
  '42501', null, 'only names the app creates'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('receipts', 'ticket.jpg') $$, '42501', null, 'nor outside a folder'
);
select is((select count(*) from storage.objects where bucket_id = 'receipts'), 2::bigint, 'they see the tickets');
select pg_temp.act_as('sofia');
select is((select count(*) from storage.objects where bucket_id = 'receipts'), 2::bigint, 'and so does the rest of the Plan');
select pg_temp.act_as('beto');
select is_empty($$ select 1 from storage.objects where bucket_id = 'receipts' $$, 'a stranger does not');

select pg_temp.act_as('luis');
select lives_ok(
  $$ select pg_temp.add(7, 20000, '[["Tacos", 20000, "Ana"]]', pg_temp.photo(1)) $$, 'an expense carries its ticket'
);
select is(
  (select receipt_path from public.expenses where id = pg_temp.expense(7)), pg_temp.photo(1), 'and says which one'
);
select throws_ok(
  $$ select pg_temp.add(21, 100, '[["Tacos", 100, "Ana"]]', pg_temp.photo(1)) $$, '23505', null, 'a ticket is of one expense'
);
select throws_ok(
  $$ select pg_temp.add(21, 100, '[["Tacos", 100, "Ana"]]', pg_temp.photo(9)) $$, 'receipt_not_found', 'a photo that was not uploaded'
);
reset role;
insert into storage.objects (bucket_id, name, owner_id) values
  ('receipts', pg_temp.photo(1, 'Depa'), pg_temp.person('beto')::text);
set local role authenticated;
select throws_ok(
  $$ select pg_temp.add(21, 100, '[["Tacos", 100, "Ana"]]', pg_temp.photo(1, 'Depa')) $$, '23514', null,
  'the photo of another Plan'
);

-- The Storage API sets this before deleting; it is what lets the policy decide instead of the trigger.
set local storage.allow_delete_query = 'true';
create function pg_temp.remove(photo text) returns bigint language sql as $$
  with gone as (delete from storage.objects where bucket_id = 'receipts' and name = photo returning 1)
  select count(*) from gone
$$;
select is(pg_temp.remove(pg_temp.photo(1)), 0::bigint, 'the ticket of an expense cannot be removed');
select pg_temp.act_as('sofia');
select is(pg_temp.remove(pg_temp.photo(2)), 0::bigint, 'nor a loose one of somebody else');
select pg_temp.act_as('beto');
select is(pg_temp.remove(pg_temp.photo(2)), 0::bigint, 'a stranger removes nothing');
select pg_temp.act_as('luis');
select is(pg_temp.remove(pg_temp.photo(2)), 1::bigint, 'whoever uploaded a loose one removes it');
select lives_ok(
  $$ select pg_temp.edit(7, 1, 20000, '[["Tacos", 20000, "Ana"]]') $$, 'the photo is taken off the expense'
);
select is(
  pg_temp.last_changes(),
  jsonb_build_object('title', 'La cena', 'receipt_path', jsonb_build_array(pg_temp.photo(1), null)),
  'and the history tells it'
);
select pg_temp.act_as('ana');
select is(pg_temp.remove(pg_temp.photo(1)), 1::bigint, 'an admin removes what others left loose');

-- A photo that is no longer there does not stop the rest of the expense from changing.
reset role;
insert into storage.objects (bucket_id, name) values ('receipts', pg_temp.photo(3));
set local role authenticated;
select pg_temp.edit(7, 2, 20000, '[["Tacos", 20000, "Ana"]]', pg_temp.photo(3));
reset role;
set local storage.allow_delete_query = 'true';
delete from storage.objects where name = pg_temp.photo(3);
set local role authenticated;
select lives_ok(
  $$ select pg_temp.edit(7, 3, 30000, '[["Tacos", 30000, "Ana"]]', pg_temp.photo(3)) $$, 'a lost photo blocks nothing'
);

select lives_ok($$ select public.archive_plan(pg_temp.plan_of('Playa')) $$, 'the Plan is archived');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('receipts', pg_temp.photo(4)) $$, '42501', null,
  'an archived Plan takes no tickets'
);
select throws_ok($$ select public.start_receipt_scan(pg_temp.plan_of('Playa')) $$, 'plan_archived', 'nor reads them');
select public.reopen_plan(pg_temp.plan_of('Playa'));

reset role;
insert into storage.objects (bucket_id, name, owner_id)
  select 'receipts', pg_temp.photo(100 + n), pg_temp.person('luis')::text from generate_series(1, 60) n;
set local role authenticated;
select pg_temp.act_as('luis');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('receipts', pg_temp.photo(5)) $$, '42501', null, 'no more than 60 a day'
);
select pg_temp.act_as('sofia');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('receipts', pg_temp.photo(5)) $$, 'the limit is for each person'
);

-- ── Reading tickets with AI ─────────────────────────────────────────────────────────────────────

reset role;
create function pg_temp.scans(who text, how_many integer, ended text, at timestamptz default now())
returns void language sql as $$
  insert into private.receipt_scans (user_id, created_at, finished_at, outcome)
    select pg_temp.person(who), at, case when ended is not null then at end, ended
    from generate_series(1, how_many)
$$;
set local role authenticated;

select pg_temp.act_as('ana');
select results_eq('select * from public.my_scans()', $$ values (30, 30, null::text) $$, 'everybody starts with 30 a month');
select lives_ok($$ select public.start_receipt_scan(pg_temp.plan_of('Playa')) $$, 'a member scans');
select is((select remaining from public.my_scans()), 29, 'and has one less');
select pg_temp.act_as('luis');
select is((select remaining from public.my_scans()), 30, 'the others keep theirs');
select pg_temp.act_as('beto');
select throws_ok(
  $$ select public.start_receipt_scan(pg_temp.plan_of('Playa')) $$, 'plan_not_found', 'a stranger does not scan for a Plan'
);
select throws_ok(
  $$ select public.finish_receipt_scan(gen_random_uuid(), 'busy') $$, '42501', null, 'people do not say how a scan ended'
);
select throws_ok('select * from private.receipt_scans', '42501', null, 'nor read the scans of everybody');
select throws_ok('update private.scan_settings set is_on = false', '42501', null, 'nor turn them off');

-- Only the server knows how it ended.
reset role;
set local role service_role;
select lives_ok(
  $$ select public.finish_receipt_scan('00000000-0000-4000-8000-000000000000', 'read') $$, 'an unknown scan changes nothing'
);
reset role;
create function pg_temp.finish(who text, how text) returns void language sql as $$
  select public.finish_receipt_scan(
    (select id from private.receipt_scans where user_id = pg_temp.person(who) and outcome is null
     order by created_at desc limit 1), how, 'model', 10, 20)
$$;
select pg_temp.finish('ana', 'busy');
set local role authenticated;
select pg_temp.act_as('ana');
select is((select remaining from public.my_scans()), 30, 'a failure that is not theirs gives it back');
reset role;
select results_eq(
  $$ select outcome, model, input_tokens, output_tokens, finished_at is not null from private.receipt_scans $$,
  $$ values ('busy', 'model', 10, 20, true) $$, 'what it used is written down'
);
select throws_ok(
  $$ insert into private.receipt_scans (outcome, finished_at) values ('great', now()) $$, '23514', null, 'an unknown ending'
);

select pg_temp.scans('ana', 3, null, now() - interval '6 minutes');
set local role authenticated;
select is((select remaining from public.my_scans()), 30, 'and so does one that never ended');

reset role;
select pg_temp.scans('ana', 11, 'busy');
set local role authenticated;
select throws_ok(
  $$ select public.start_receipt_scan(pg_temp.plan_of('Playa')) $$, 'too_many_scans', 'failing is free, but not all day'
);

reset role;
delete from private.receipt_scans;
select pg_temp.scans('ana', 29, 'read', greatest(private.start_of('month'), now() - interval '2 hours'));
select pg_temp.scans('ana', 5, 'read', private.start_of('month') - interval '1 minute');
-- On the first of the month all of those could be from this last hour.
update private.receipt_scans set created_at = private.start_of('month')
  where created_at > now() - interval '1 hour' and private.start_of('month') < now() - interval '1 hour';
set local role authenticated;
select is((select remaining from public.my_scans()), 1, 'last month does not count');

reset role;
delete from private.receipt_scans;
update private.scan_settings set monthly_per_person = 2;
select pg_temp.scans('ana', 1, 'read');
select pg_temp.scans('ana', 1, 'not_a_receipt');
set local role authenticated;
select is((select remaining from public.my_scans()), 0, 'a photo of something else also counts');
select throws_ok(
  $$ select public.start_receipt_scan(pg_temp.plan_of('Playa')) $$, 'scan_limit_reached', 'and there are no more this month'
);

reset role;
update private.scan_settings set monthly_per_person = 30, daily_total = 2;
set local role authenticated;
select pg_temp.act_as('luis');
select is((select refusal from public.my_scans()), 'scans_full_today', 'the app stops at its daily limit');
select throws_ok(
  $$ select public.start_receipt_scan(pg_temp.plan_of('Playa')) $$, 'scans_full_today', 'for everybody'
);

reset role;
update private.scan_settings set daily_total = 100, is_on = false;
set local role authenticated;
select throws_ok($$ select public.start_receipt_scan(pg_temp.plan_of('Playa')) $$, 'scan_off', 'it can be turned off');

-- The credit runs out.
reset role;
update private.scan_settings set is_on = true;
set local role authenticated;
select public.start_receipt_scan(pg_temp.plan_of('Playa'));
reset role;
select pg_temp.finish('luis', 'out_of_credit');
set local role authenticated;
select is((select refusal from public.my_scans()), 'scan_off', 'without credit it stops for a while');
reset role;
select ok(
  (select paused_until between now() + interval '59 minutes' and now() + interval '61 minutes' from private.scan_settings),
  'an hour'
);
update private.scan_settings set paused_until = now() - interval '1 second';
set local role authenticated;
select is((select refusal from public.my_scans()), null, 'and then it tries again by itself');
select public.start_receipt_scan(pg_temp.plan_of('Playa'));
reset role;
select pg_temp.finish('luis', 'out_of_credit');
select results_eq(
  $$ select kind, times, resolved_at is null from private.platform_alerts $$,
  $$ values ('scan_out_of_credit', 2, true) $$, 'the author has one alert, not one for each ticket'
);
update private.scan_settings set paused_until = null;
set local role authenticated;
select public.start_receipt_scan(pg_temp.plan_of('Playa'));
reset role;
select pg_temp.finish('luis', 'read');
select is_empty('select 1 from private.platform_alerts where resolved_at is null', 'once it works, the alert is closed');

-- A scan ends once: a late answer does not pause what already works.
select public.finish_receipt_scan(
  (select id from private.receipt_scans where outcome = 'read' order by finished_at desc limit 1), 'misconfigured');
select is_empty('select 1 from private.platform_alerts where resolved_at is null', 'a scan ends only once');

-- ── Leaving ─────────────────────────────────────────────────────────────────────────────────────

delete from auth.users where id = pg_temp.person('luis');
select isnt_empty('select 1 from private.receipt_scans where user_id is null', 'the count stays without the person');
select lives_ok($$ delete from public.plans where name = 'Playa' $$, 'a Plan goes with everything in it');
select is_empty('select 1 from public.expense_item_members', 'without leaving loose items');

select * from finish();
rollback;
