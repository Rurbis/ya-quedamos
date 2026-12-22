-- Limits that the security review before the launch asked for (SPEC-launch §4). None of them gets in the
-- way of normal use: they stop one account from bothering others, or from filling what everybody shares.

-- ── Changes in a Plan ───────────────────────────────────────────────────────────────────────────

create index activity_log_actor
  on public.activity_log (plan_id, actor_member_id, created_at desc);

/*
 * The same as before, with a limit: 500 changes a day for each person in each Plan. Every change is a line
 * in the history, which is never deleted. Leaving a Plan asks for neither an admin nor an open Plan, so the
 * limit never keeps anybody in; deleting an account does not come through here.
 */
create or replace function private.enter_plan(
  plan uuid,
  needs_admin boolean default false,
  needs_active boolean default true
)
returns public.plan_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  plan_status text;
  caller public.plan_members;
begin
  select status into plan_status from public.plans where id = plan for no key update;
  select * into caller
    from public.plan_members
    where plan_id = plan and user_id = auth.uid() and status = 'active';

  if caller.id is null then
    raise exception 'plan_not_found';
  end if;
  if needs_admin and caller.role <> 'admin' then
    raise exception 'admin_only';
  end if;
  if needs_active and plan_status <> 'active' then
    raise exception 'plan_archived';
  end if;
  if (needs_admin or needs_active) and exists (
    select 1
    from public.activity_log as entry
    where entry.plan_id = plan and entry.actor_member_id = caller.id
      and entry.created_at > now() - interval '1 day'
    order by entry.created_at desc
    offset 499
  ) then
    raise exception 'too_many_changes';
  end if;
  return caller;
end;
$$;

-- ── Asking to come in ───────────────────────────────────────────────────────────────────────────

-- The same as before, with a limit: whoever cancels three requests in a day waits to ask again. Every
-- request is a notice for every admin, and cancelling it let the person ask again right away.
create or replace function public.request_to_join(token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  invite constant public.plan_invites := private.find_invite(token);
begin
  if invite.id is null then
    return false;
  end if;
  if not exists (select 1 from public.profiles where id = me and display_name is not null) then
    raise exception 'profile_incomplete';
  end if;

  -- One at a time per Plan, so the checks stay true until the request is in.
  perform 1 from public.plans where id = invite.plan_id for no key update;
  if exists (
    select 1
    from public.plan_members
    where plan_id = invite.plan_id and user_id = me and status = 'active'
  ) or exists (
    select 1
    from public.join_requests
    where plan_id = invite.plan_id and user_id = me and status = 'pending'
  ) then
    return true;
  end if;
  if exists (
    select 1 from public.join_requests where invite_id = invite.id and user_id = me and status = 'rejected'
  ) then
    raise exception 'request_rejected';
  end if;
  if (
    select count(*)
    from public.join_requests
    where plan_id = invite.plan_id and user_id = me and status = 'cancelled'
      and created_at > now() - interval '1 day'
  ) >= 3 then
    raise exception 'asked_too_often';
  end if;
  if (
    select count(*)
    from public.join_requests
    where plan_id = invite.plan_id and status = 'pending'
  ) >= 50 then
    raise exception 'too_many_requests';
  end if;

  insert into public.join_requests (plan_id, user_id, invite_id) values (invite.plan_id, me, invite.id);
  return true;
end;
$$;

-- ── What a recurring expense keeps ──────────────────────────────────────────────────────────────

/*
 * Payers, split and items are kept as JSON, and what came with them was kept too, of any size: everybody
 * in the Plan reads it. Only what an expense needs stays. By item there is no other split.
 */
create function private.keep_known_parts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.payers := coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'member_id', (payer.value ->> 'member_id')::uuid,
        'amount_minor', (payer.value ->> 'amount_minor')::bigint
      ) order by payer.place
    )
    from jsonb_array_elements(new.payers) with ordinality as payer (value, place)
  ), '[]');
  new.split := case
    when new.split_method = 'items' then '[]'
    else coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'member_id', (part.value ->> 'member_id')::uuid, 'value', (part.value ->> 'value')::bigint
        ) order by part.place
      )
      from jsonb_array_elements(new.split) with ordinality as part (value, place)
    ), '[]')
  end;
  new.items := (
    select jsonb_agg(
      jsonb_build_object(
        'name', item.value ->> 'name',
        'amount_minor', (item.value ->> 'amount_minor')::bigint,
        'member_ids', coalesce((
          select jsonb_agg(taken.value::uuid order by taken.place)
          from jsonb_array_elements_text(item.value -> 'member_ids') with ordinality as taken (value, place)
        ), '[]')
      ) order by item.place
    )
    from jsonb_array_elements(new.items) with ordinality as item (value, place)
  );
  return new;
end;
$$;

create trigger recurring_expenses_keep_known_parts
  before insert or update of payers, split, items, split_method on public.recurring_expenses
  for each row execute function private.keep_known_parts();
update public.recurring_expenses set payers = payers;

-- ── Reading tickets ─────────────────────────────────────────────────────────────────────────────

/*
 * The same as before, with a limit: 20 a day for each person, however they end. The app reads 100 a day
 * for everybody, and one that never ends is given back: one person could take them all.
 */
create or replace function public.start_receipt_scan(plan_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  refusal text;
  scan_id uuid;
begin
  perform private.enter_plan(plan_id);
  -- One at a time per person: two at once would both take the last one.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));

  refusal := private.scan_refusal();
  if refusal is not null then
    raise exception '%', refusal;
  end if;
  if private.scans_left() = 0 then
    raise exception 'scan_limit_reached';
  end if;
  -- Failures are free, so something has to stop somebody from failing all day.
  if (
    select count(*)
    from private.receipt_scans
    where user_id = auth.uid() and created_at > now() - interval '1 day'
  ) >= 20 then
    raise exception 'too_many_scans_today';
  end if;
  if (
    select count(*)
    from private.receipt_scans
    where user_id = auth.uid() and created_at > now() - interval '1 hour'
  ) >= 15 then
    raise exception 'too_many_scans';
  end if;

  insert into private.receipt_scans (user_id) values (auth.uid()) returning id into scan_id;
  return scan_id;
end;
$$;

revoke execute on function private.keep_known_parts() from public, anon, authenticated;
